import * as fs from "node:fs";
import { cloud } from "../../../integrations/cloudinary/cloudinary.client";
import { env } from "../../../config/env";

export async function uploadToCloud({ req, title, localFilePath }: { req: any; title: string; localFilePath: string }) {
  return new Promise((resolve, reject) => {
    cloud.uploader.upload(
      localFilePath,
      {
        folder: `${env.appName}/${req.user._id}/${title}_${Date.now()}`,
        resource_type: "video",
      },
      (error: any, result: any) => {
        fs.unlink(localFilePath, () => undefined);
        if (error) return reject(new Error("An error occurred while uploading the video to Cloudinary"));
        resolve(result);
      }
    );
  });
}

export default uploadToCloud;
