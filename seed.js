import { client, listings } from "./db.js";
const rows = [
  ["iPhone 12, 128GB", "Electronics", 28500],
  ["Teak study table", "Furniture", 6500],
  ["Yamaha FZS 2021", "Vehicles", 165000],
  ["CSE textbook set", "Books", 1800],
  ["Denim jacket", "Fashion", 900],
  ["Walton refrigerator", "Home Appliances", 18000],
  ["Dell Latitude laptop", "Electronics", 24000],
  ["Wooden bookshelf", "Furniture", 3200],
  ["Road bicycle", "Vehicles", 11000],
  ["IELTS preparation books", "Books", 1100],
  ["Leather office shoes", "Fashion", 1500],
  ["Microwave oven", "Home Appliances", 5500],
];
const areas = ["Bashundhara", "Mirpur", "Dhanmondi", "Uttara"];
await listings.deleteMany({ sample: true });
await listings.insertMany(
  rows.map(([title, category, price], i) => ({
    title,
    category,
    price,
    location: `${areas[i % 4]}, Dhaka`,
    condition: ["used", "like-new", "refurbished"][i % 3],
    description: `Sample listing: ${title} in working order, available to inspect.`,
    images: [],
    status: "active",
    isFeatured: i < 6,
    views: i * 7,
    createdAt: new Date(Date.now() - i * 864e5),
    sample: true,
  })),
);
await client.close();
console.log("Seeded 12 sample listings");
