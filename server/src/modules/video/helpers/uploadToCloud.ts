import * as fs from "node:fs";
import { cloud } from "../../../utils/multer/cloudinary.multer";
import { env } from "../../../config/env";

const uploadToCloud = async ({ req, title, localFilePath }: { req: any; title: string; localFilePath: string }) => {
  return new Promise((resolve, reject) => {
    cloud.uploader.upload(
      localFilePath,
      {
        folder: `${env.appName}/${req.user._id}/${title}_${Date.now()}`,
        resource_type: "video",
      },
      (error: any, result: any) => {
        if (error) {
          console.error("Cloudinary upload error:", error);
          fs.unlink(localFilePath, (unlinkErr) => {
            if (unlinkErr) console.warn("Failed to delete local video file after upload error:", unlinkErr);
          });
          return reject(new Error("An error occurred while uploading the video to Cloudinary"));
        }

        fs.unlink(localFilePath, (err) => {
          if (err) console.warn("Failed to delete local video file:", err);
        });

        resolve(result);
      }
    );
  });
};

export default uploadToCloud;
