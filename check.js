import { client, listings } from "./db.js";

const latest = await listings
  .find({ sample: { $ne: true } })
  .sort({ createdAt: -1 })
  .limit(3)
  .toArray();

console.log(latest.map(({ images, description, ...rest }) => rest));
await client.close();
