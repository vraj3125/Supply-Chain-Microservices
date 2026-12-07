import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

export const connect = async () => {
  try {
    if (!process.env.MONGODBURL) throw new Error("MONGODBURL is required");
    const mongoUrl = new URL(process.env.MONGODBURL);
    // The order + outbox write must be atomic. Local Compose runs a single-node
    // replica set; this preserves the configured database and credentials.
    mongoUrl.searchParams.set("replicaSet", process.env.MONGO_REPLICA_SET || "rs0");
    await mongoose.connect(mongoUrl.toString());
    console.log("Successfully connected to the order database.");
  } catch (error) {
    console.error("Database connection failed!", error);
    throw error;
  }
};
