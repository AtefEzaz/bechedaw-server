import { client, listings } from "./db.js";

const source = await listings.findOne({ title: "Yamaha FZS Fi 2025" });

if (!source?.sellerId) {
  console.log("Source product not found");
} else {
  const result = await listings.updateMany(
    { sample: true },
    { $set: { sellerId: source.sellerId } },
  );
  console.log(`Updated ${result.modifiedCount} products`);
}

await client.close();
