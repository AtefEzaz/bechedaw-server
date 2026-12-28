import { Router } from "express";
import { ObjectId } from "mongodb";
import { client, listings } from "./db.js";
import { guard } from "./routes.js";

const db = client.db("bechedaw");
const orders = db.collection("orders");
const payments = db.collection("payments");
const SSL = "https://sandbox.sslcommerz.com";
const store = () => ({
  store_id: process.env.SSL_STORE_ID,
  store_passwd: process.env.SSL_STORE_PASSWORD,
});
const member = guard(() => true);
const router = Router();

router.post("/orders", member, async (req, res) => {
  const { listingId, address, phone } = req.body ?? {};
  if (
    !ObjectId.isValid(listingId) ||
    typeof address !== "string" ||
    address.trim().length < 5 ||
    !/^01\d{9}$/.test(phone)
  )
    return res
      .status(400)
      .json({ message: "Enter your address and an 11 digit phone number." });
  const l = await listings.findOne({
    _id: new ObjectId(listingId),
    status: "active",
  });
  if (!l?.sellerId)
    return res
      .status(400)
      .json({ message: "This listing can't be bought (sold or sample item)." });
  if (l.sellerId.equals(req.user._id))
    return res.status(400).json({ message: "You can't buy your own listing." });
  const { insertedId } = await orders.insertOne({
    buyerId: req.user._id,
    sellerId: l.sellerId,
    listingId: l._id,
    title: l.title,
    amount: l.price,
    status: "pending",
    paymentStatus: "unpaid",
    shippingAddress: address.trim(),
    createdAt: new Date(),
  });
  const back = `${process.env.SERVER_URL}/api/payments`;
  const r = await fetch(`${SSL}/gwprocess/v4/api.php`, {
    method: "POST",
    body: new URLSearchParams({
      ...store(),
      total_amount: l.price,
      currency: "BDT",
      tran_id: String(insertedId),
      success_url: `${back}/success`,
      fail_url: `${back}/fail`,
      cancel_url: `${back}/fail`,
      ipn_url: `${back}/ipn`,
      cus_name: req.user.name,
      cus_email: req.user.email,
      cus_phone: phone,
      cus_add1: address,
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      shipping_method: "NO",
      product_name: l.title,
      product_category: l.category,
      product_profile: "general",
    }),
  });
  const session = await r.json();
  if (session.status !== "SUCCESS")
    return res
      .status(502)
      .json({ message: session.failedreason || "Payment could not start." });
  res.json({ url: session.GatewayPageURL });
});

// Never trust the callback body: ask SSLCommerz to validate it.
async function confirmPayment({ val_id }) {
  if (!val_id) return false;
  const q = new URLSearchParams({ val_id, ...store(), format: "json" });
  const v = await (
    await fetch(`${SSL}/validator/api/validationserverAPI.php?${q}`)
  ).json();
  if (
    !["VALID", "VALIDATED"].includes(v.status) ||
    !ObjectId.isValid(v.tran_id)
  )
    return false;
  const order = await orders.findOne({ _id: new ObjectId(v.tran_id) });
  if (!order || Number(v.currency_amount ?? v.amount) !== order.amount)
    return false;
  const claim = await listings.updateOne(
    {
      _id: order.listingId,
      $or: [{ status: "active" }, { soldOrderId: order._id }],
    },
    { $set: { status: "sold", soldOrderId: order._id } },
  );
  await payments.updateOne(
    { transactionId: v.tran_id },
    {
      $setOnInsert: {
        orderId: order._id,
        transactionId: v.tran_id,
        amount: order.amount,
        method: "sslcommerz",
        status: "paid",
        gatewayResponse: v,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
  // If another buyer got the item first, cancel this order so an admin can refund it.
  await orders.updateOne(
    { _id: order._id, paymentStatus: { $in: ["unpaid", "failed"] } },
    {
      $set: {
        paymentStatus: "paid",
        status: claim.matchedCount ? "confirmed" : "cancelled",
      },
    },
  );
  return true;
}
const done = (res, result) =>
  res.redirect(303, `${process.env.CLIENT_URL}/dashboard?payment=${result}`);
router.post("/payments/success", async (req, res) =>
  done(res, (await confirmPayment(req.body)) ? "success" : "failed"),
);
router.post("/payments/ipn", async (req, res) => {
  await confirmPayment(req.body);
  res.sendStatus(200);
});
router.post("/payments/fail", async (req, res) => {
  if (ObjectId.isValid(req.body?.tran_id))
    await orders.updateOne(
      { _id: new ObjectId(req.body.tran_id), paymentStatus: "unpaid" },
      { $set: { paymentStatus: "failed", status: "cancelled" } },
    );
  done(res, "failed");
});

router.get("/orders", member, async (req, res, next) => {
  try {
    const me = req.user._id;
    const rows = await orders
      .find({ $or: [{ buyerId: me }, { sellerId: me }] })
      .sort({ createdAt: -1 })
      .toArray();
    const same = (id) => String(id) === String(me);

    res.json(
      rows.map((o) => ({
        ...o,
        next:
          same(o.sellerId) && o.status === "confirmed"
            ? "shipped"
            : same(o.buyerId) && o.status === "shipped"
              ? "delivered"
              : null,
      })),
    );
  } catch (error) {
    console.error("GET /orders failed:", error);
    next(error);
  }
});

router.patch("/orders/:id", member, async (req, res) => {
  if (!ObjectId.isValid(req.params.id))
    return res.status(400).json({ message: "Invalid id" });
  const next = req.body?.status;
  const rule = {
    shipped: ["sellerId", "confirmed"],
    delivered: ["buyerId", "shipped"],
  }[next];
  if (!rule) return res.status(400).json({ message: "Invalid status" });
  const r = await orders.updateOne(
    {
      _id: new ObjectId(req.params.id),
      [rule[0]]: req.user._id,
      status: rule[1],
    },
    { $set: { status: next } },
  );
  r.modifiedCount
    ? res.json({ ok: true })
    : res.status(403).json({ message: "Not allowed" });
});
export default router;
