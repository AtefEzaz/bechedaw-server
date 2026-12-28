import { client, listings } from "./db.js";

const users = client.db("bechedaw").collection("users");
const owner = await users.findOne({ role: "admin" });

if (!owner) {
  console.log("Make one account an admin first");
} else {
  const r = await listings.updateMany(
    { sellerId: null },
    { $set: { sellerId: owner._id } },
  );
  console.log("Fixed products:", r.modifiedCount);
}
await client.close();
