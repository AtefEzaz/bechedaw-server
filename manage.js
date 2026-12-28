// Product management. Admins manage everything, approved sellers only their own.
import { Router } from "express";
import { ObjectId } from "mongodb";
import { listings } from "./db.js";
import { guard } from "./routes.js";
import { uploadImage } from "./imgbb.js";

const staff = guard(
  (u) =>
    u.role === "admin" ||
    (u.role === "seller" && u.sellerStatus === "approved"),
);
const router = Router();
const own = (user) => (user.role === "admin" ? {} : { sellerId: user._id });

function readProduct(body = {}) {
  const data = {};
  for (const key of [
    "title",
    "description",
    "category",
    "condition",
    "location",
    "image",
  ]) {
    if (typeof body[key] !== "string" || !body[key].trim()) return null;
    data[key] = body[key].trim();
  }
  const price = Number(body.price);
  if (
    !(price >= 10) ||
    !["new", "like-new", "used", "refurbished"].includes(data.condition) ||
    !/^https:\/\//.test(data.image)
  )
    return null;
  const { image, ...rest } = data;
  return { ...rest, price, images: [image] };
}

router.post("/upload", staff, async (req, res) => {
  const base64 = String(req.body?.image || "").split(",")[1];
  if (!base64) return res.status(400).json({ message: "Choose an image." });
  res.json({ url: await uploadImage(base64) });
});
router.get("/manage", staff, async (req, res) =>
  res.json(
    await listings
      .find(own(req.user))
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray(),
  ),
);
router.post("/manage", staff, async (req, res) => {
  const data = readProduct(req.body);
  if (!data)
    return res.status(400).json({
      message: "Fill every field and add a photo. Minimum price is 10.",
    });
  const status = req.user.role === "admin" ? "active" : "pending";
  await listings.insertOne({
    ...data,
    status,
    sellerId: req.user._id,
    isFeatured: false,
    views: 0,
    createdAt: new Date(),
  });
  res.status(201).json({ ok: true });
});
router.put("/manage/:id", staff, async (req, res) => {
  const data = readProduct(req.body);
  if (!data || !ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: "Check the fields and photo." });
  const admin = req.user.role === "admin";
  const r = await listings.updateOne(
    {
      _id: new ObjectId(req.params.id),
      ...own(req.user),
      ...(!admin && { status: { $ne: "sold" } }),
    },
    {
      $set: {
        ...data,
        ...(!admin && { status: "pending" }),
        updatedAt: new Date(),
      },
    },
  );
  r.matchedCount
    ? res.json({ ok: true })
    : res.status(403).json({ message: "You can't edit this product." });
});
router.delete("/manage/:id", staff, async (req, res) => {
  if (!ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: "Invalid id" });
  const r = await listings.deleteOne({
    _id: new ObjectId(req.params.id),
    ...own(req.user),
  });
  r.deletedCount
    ? res.json({ ok: true })
    : res.status(403).json({ message: "You can't delete this product." });
});
export default router;
