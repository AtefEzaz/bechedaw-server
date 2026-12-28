import { Router } from "express";
import { ObjectId } from "mongodb";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { client, listings } from "./db.js";

const users = client.db("bechedaw").collection("users");
const url = process.env.CLIENT_URL;
const jwks = createRemoteJWKSet(new URL(`${url}/api/auth/jwks`));
export const guard = (allow) => async (req, res, next) => {
  let id;
  try {
    const token = req.headers.authorization?.split(" ")[1];
    id = (await jwtVerify(token, jwks, { issuer: url, audience: url })).payload.id;
  } catch { return res.status(401).json({ message: "Please log in again." }); }
  req.user = await users.findOne({ _id: new ObjectId(id) });
  if (!req.user || req.user.isBanned || !allow(req.user)) return res.status(403).json({ message: "You don't have access." });
  next();
};
const seller = guard((u) => u.role === "seller" && u.sellerStatus === "approved");
const admin = guard((u) => u.role === "admin");
const router = Router();

router.get("/mine", seller, async (req, res) => res.json(await listings.find({ sellerId: req.user._id }).toArray()));
router.post("/listings", seller, async (req, res) => {
  const b = req.body ?? {};
  const text = ["title", "description", "category", "condition", "location", "image"];
  const price = Number(b.price);
  if (text.some((k) => typeof b[k] !== "string" || !b[k].trim()) || !(price > 0) || !/^https?:\/\//.test(b.image)
    || !["new", "like-new", "used", "refurbished"].includes(b.condition))
    return res.status(400).json({ message: "Fill every field with a valid value." });
  const { title, description, category, condition, location, image } = b;
  await listings.insertOne({ title, description, category, condition, location, price, images: [image],
    sellerId: req.user._id, status: "pending", isFeatured: false, views: 0, createdAt: new Date() });
  res.status(201).json({ ok: true });
});
router.get("/admin/pending", admin, async (req, res) => res.json({
  listings: await listings.find({ status: "pending" }).toArray(),
  sellers: await users.find({ sellerStatus: "pending" }, { projection: { name: 1, email: 1 } }).toArray(),
}));
router.patch("/admin/:type/:id", admin, async (req, res) => {
  const { type, id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: "Invalid id" });
  const status = req.body?.approve === true ? "approved" : "rejected";
  if (type === "sellers") await users.updateOne({ _id: new ObjectId(id), sellerStatus: "pending" }, { $set: { sellerStatus: status } });
  else await listings.updateOne({ _id: new ObjectId(id), status: "pending" }, { $set: { status: status === "approved" ? "active" : "rejected" } });
  res.json({ ok: true });
});
export default router;
