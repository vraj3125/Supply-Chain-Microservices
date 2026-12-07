import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

export const connect = async () => {
  try {
    if (!process.env.MONGODBURL) throw new Error("MONGODBURL is required");
    const mongoUrl = new URL(process.env.MONGODBURL);
    mongoUrl.searchParams.set("replicaSet", process.env.MONGO_REPLICA_SET || "rs0");
    await mongoose.connect(mongoUrl.toString());
    console.log("Successfully connected to the product database.");
  } catch (error) {
    console.error("Database connection failed!", error);
    throw error;
  }
};
