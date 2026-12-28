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
  ["Samsung Galaxy A52", "Electronics", 17000],
  ["Sony headphones", "Electronics", 6500],
  ["Canon DSLR camera", "Electronics", 38000],
  ["Office chair", "Furniture", 3500],
  ["Three seat sofa", "Furniture", 15000],
  ["Wooden wardrobe", "Furniture", 12000],
  ["Electric scooter", "Vehicles", 42000],
  ["Kids cycle", "Vehicles", 3200],
  ["Honda CB Hornet", "Vehicles", 135000],
  ["English novel bundle", "Books", 900],
  ["JavaScript programming book", "Books", 600],
  ["HSC physics book set", "Books", 500],
  ["Jamdani saree", "Fashion", 4000],
  ["Running shoes", "Fashion", 1800],
  ["Wrist watch", "Fashion", 2200],
  ["Washing machine", "Home Appliances", 12000],
  ["Ceiling fan", "Home Appliances", 1500],
  ["Rice cooker", "Home Appliances", 1700],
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
console.log(`Seeded ${rows.length} sample listings`);
