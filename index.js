import express from "express";
import cors from "cors";
import { ObjectId } from "mongodb";
import { client, listings } from "./db.js";
import router from "./routes.js";
import orderRoutes from "./orders.js";
import assistant from "./assistant.js";
import manage from "./manage.js";
import extras from "./extras.js";

const app = express();
app.get("/", (req, res) => res.send("Bechedaw API is running"));
app.use(cors({ origin: process.env.CLIENT_URL }));

// Temporary check: stays above the other routes
app.get("/api/health", async (req, res, next) => {
  try {
    await client.db("bechedaw").command({ ping: 1 });
    res.json({ database: "connected" });
  } catch (error) {
    next(error);
  }
});

app.use("/api/upload", express.json({ limit: "4mb" }));
app.use("/api/apply", express.json({ limit: "1mb" }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use("/api", router);
app.use("/api", orderRoutes);
app.use("/api", assistant);
app.use("/api", manage);
app.use("/api", extras);

const safe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const sorts = {
  newest: { createdAt: -1 },
  popular: { views: -1 },
  low: { price: 1 },
  high: { price: -1 },
};

app.get("/api/listings", async (req, res) => {
  const { q, category, condition, location, min, max, sort, featured } =
    req.query;
  const filter = { status: "active" };
  if (q)
    filter.$or = ["title", "description"].map((f) => ({
      [f]: { $regex: safe(q), $options: "i" },
    }));
  if (category) filter.category = String(category);
  if (condition) filter.condition = String(condition);
  if (location) filter.location = { $regex: safe(location), $options: "i" };
  if (+min || +max)
    filter.price = { ...(+min && { $gte: +min }), ...(+max && { $lte: +max }) };
  if (featured) filter.isFeatured = true;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const [items, total] = await Promise.all([
    listings
      .find(filter)
      .sort({ ...(sorts[sort] || sorts.newest), _id: 1 })
      .skip((page - 1) * 6)
      .limit(6)
      .toArray(),
    listings.countDocuments(filter),
  ]);
  res.json({ items, page, pages: Math.ceil(total / 6), total });
});

app.get("/api/listings/:id", async (req, res) => {
  if (!ObjectId.isValid(req.params.id))
    return res.status(404).json({ message: "Not found" });
  const item = await listings.findOneAndUpdate(
    { _id: new ObjectId(req.params.id), status: "active" },
    { $inc: { views: 1 } },
    { returnDocument: "after" },
  );
  item ? res.json(item) : res.status(404).json({ message: "Not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  // "error" and "code" are temporary, for debugging
  res
    .status(500)
    .json({ message: "Server error", error: err.name, code: err.code });
});

if (!process.env.VERCEL) app.listen(5000, () => console.log("API on :5000"));
export default app;
