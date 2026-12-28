import "dotenv/config";
import { MongoClient } from "mongodb";
export const client = new MongoClient(process.env.MONGODB_URI);
export const listings = client.db("bechedaw").collection("listings");
