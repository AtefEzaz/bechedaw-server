// Wishlist, featured, reviews, seller applications and user moderation.
import { Router } from "express";
import { ObjectId } from "mongodb";
import { client, listings } from "./db.js";
import { guard } from "./routes.js";

const db = client.db("bechedaw");
const users = db.collection("users"),
  reviews = db.collection("reviews"),
  orders = db.collection("orders"),
  apps = db.collection("sellerApplications");
reviews.createIndex({ orderId: 1 }, { unique: true }).catch(console.error);
const member = guard(() => true);
const admin = guard((u) => u.role === "admin");
const staff = guard(
  (u) =>
    u.role === "admin" ||
    (u.role === "seller" && u.sellerStatus === "approved"),
);
const router = Router();
router.param("id", (req, res, next, id) =>
  ObjectId.isValid(id)
    ? next()
    : res.status(400).json({ message: "Invalid id" }),
);
const oid = (req) => new ObjectId(req.params.id);

router.get("/wishlist", member, async (req, res) =>
  res.json(
    await listings
      .find(
        { _id: { $in: req.user.wishlist || [] } },
        { projection: { title: 1, price: 1, status: 1 } },
      )
      .toArray(),
  ),
);
router.post("/wishlist/:id", member, async (req, res) => {
  const saved = (req.user.wishlist || []).some((x) => x.equals(oid(req)));
  await users.updateOne(
    { _id: req.user._id },
    saved
      ? { $pull: { wishlist: oid(req) } }
      : { $addToSet: { wishlist: oid(req) } },
  );
  res.json({ saved: !saved });
});
router.patch("/manage/:id/feature", staff, async (req, res) => {
  const filter = {
    _id: oid(req),
    status: "active",
    ...(req.user.role !== "admin" && { sellerId: req.user._id }),
  };
  const r = await listings.updateOne(filter, [
    { $set: { isFeatured: { $not: "$isFeatured" } } },
  ]);
  r.matchedCount
    ? res.json({ ok: true })
    : res
        .status(400)
        .json({ message: "Only your active products can be featured." });
});

router.post("/reviews", member, async (req, res) => {
  const { orderId, comment } = req.body ?? {};
  const rating = Number(req.body?.rating);
  if (
    !ObjectId.isValid(orderId) ||
    ![1, 2, 3, 4, 5].includes(rating) ||
    typeof comment !== "string" ||
    !comment.trim()
  )
    return res.status(400).json({ message: "Add a rating and a comment." });
  const o = await orders.findOne({
    _id: new ObjectId(orderId),
    buyerId: req.user._id,
    status: "delivered",
  });
  if (!o)
    return res
      .status(403)
      .json({ message: "Only delivered orders can be reviewed." });
  try {
    await reviews.insertOne({
      orderId: o._id,
      reviewerId: req.user._id,
      reviewerName: req.user.name,
      sellerId: o.sellerId,
      listingId: o.listingId,
      rating,
      comment: comment.trim().slice(0, 500),
      createdAt: new Date(),
    });
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e.code !== 11000) throw e;
    res.status(409).json({ message: "You already reviewed this order." });
  }
});
router.get("/seller-reviews/:id", async (req, res) => {
  const l = await listings.findOne({ _id: oid(req) });
  res.json(
    l?.sellerId
      ? await reviews
          .find(
            { sellerId: l.sellerId },
            { projection: { reviewerName: 1, rating: 1, comment: 1 } },
          )
          .limit(20)
          .toArray()
      : [],
  );
});

router.post("/apply", member, async (req, res) => {
  const { businessName, businessDescription, document } = req.body ?? {};
  if (req.user.role !== "user")
    return res.status(400).json({ message: "Only buyer accounts can apply." });
  if (
    ![businessName, businessDescription, document].every(
      (v) => typeof v === "string" && v.trim(),
    ) ||
    !document.startsWith("data:image/")
  )
    return res
      .status(400)
      .json({ message: "Fill every field and add your document." });
  if (await apps.findOne({ userId: req.user._id, status: "pending" }))
    return res
      .status(409)
      .json({ message: "Your application is already pending." });
  await apps.insertOne({
    userId: req.user._id,
    businessName,
    businessDescription,
    nidOrDocument: document,
    status: "pending",
    createdAt: new Date(),
  });
  res.status(201).json({ ok: true });
});
router.get("/apply", member, async (req, res) =>
  res.json(
    await apps.findOne(
      { userId: req.user._id },
      { sort: { createdAt: -1 }, projection: { status: 1 } },
    ),
  ),
);

router.get("/admin/overview", admin, async (req, res) =>
  res.json({
    users: await users
      .find(
        {},
        {
          projection: {
            name: 1,
            email: 1,
            role: 1,
            sellerStatus: 1,
            isBanned: 1,
          },
        },
      )
      .toArray(),
    applications: await apps.find({ status: "pending" }).toArray(),
    reviews: await reviews.find().sort({ createdAt: -1 }).limit(100).toArray(),
  }),
);
router.patch("/admin/applications/:id", admin, async (req, res) => {
  const status = req.body?.approve === true ? "approved" : "rejected";
  const a = await apps.findOneAndUpdate(
    { _id: oid(req), status: "pending" },
    { $set: { status, reviewedBy: req.user._id, reviewedAt: new Date() } },
  );
  if (a && status === "approved")
    await users.updateOne(
      { _id: a.userId },
      {
        $set: {
          role: "seller",
          sellerStatus: "approved",
          businessName: a.businessName,
          businessDescription: a.businessDescription,
        },
      },
    );
  res.json({ ok: true });
});
router.patch("/admin/users/:id", admin, async (req, res) => {
  const changes = {
    ban: { isBanned: true },
    unban: { isBanned: false },
    promote: { role: "seller", sellerStatus: "approved" },
    suspend: { sellerStatus: "rejected" },
  };
  const action = req.body?.action;
  if (!Object.hasOwn(changes, action))
    return res.status(400).json({ message: "Unknown action" });
  const r = await users.updateOne(
    { _id: oid(req), role: { $ne: "admin" } },
    { $set: changes[action] },
  );
  if (!r.matchedCount)
    return res
      .status(403)
      .json({ message: "Admin accounts can't be changed here." });
  const [from, to] =
    action === "ban" || action === "suspend"
      ? ["active", "suspended"]
      : ["suspended", "active"];
  await listings.updateMany(
    { sellerId: oid(req), status: from },
    { $set: { status: to } },
  );
  res.json({ ok: true });
});
router.delete("/admin/reviews/:id", admin, async (req, res) => {
  await reviews.deleteOne({ _id: oid(req) });
  res.json({ ok: true });
});
export default router;
