import mongoose from "mongoose";
import { env } from "../config/env";

const connectToDb = async () => {
  if (!env.dbUrl) {
    throw new Error("DB_URL is not configured");
  }

  try {
    await mongoose.connect(env.dbUrl);
      } catch (error) {
    console.error("Database connection failed:", error);
    throw error;
  }
};

export default connectToDb;
