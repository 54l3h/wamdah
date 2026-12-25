import path from "node:path";
import * as dotenv from "dotenv";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env";

// Legacy env location support
dotenv.config({ path: path.resolve("./src/config/.env") });

cloudinary.config({
  cloud_name: env.cloudinaryCloudName,
  api_key: env.cloudinaryApiKey,
  api_secret: env.cloudinaryApiSecret,
  secure: true,
});

export const cloud = cloudinary;
