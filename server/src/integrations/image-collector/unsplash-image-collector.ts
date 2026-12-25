import axios from "axios";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "url";
import { env } from "../../config/env";

const searchImagesByUnsplash = async (query: string, type: string) => {
  const unsplashAccessKey = env.unsplashAccessKey;
  if (!unsplashAccessKey) {
    throw new Error("UNSPLASH_ACCESS_KEY is not configured");
  }

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const downloadDir = path.resolve(__dirname, `../../../../public/templates/${type}`);

  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=30&client_id=${unsplashAccessKey}`;
  const response = await axios.get(url);
  const images = response.data.results || [];
  if (!images.length) throw new Error("No images found on Unsplash for the given query.");

  if (!fs.existsSync(downloadDir)) fs.mkdirSync(downloadDir, { recursive: true });

  const downloadedUrls = new Set<string>();
  let successfulDownloads = 0;
  let imageIndex = 0;
  const targetWidth = 1080;
  const targetHeight = 1920;

  while (successfulDownloads < 3 && imageIndex < images.length) {
    const imageUrl = images[imageIndex].urls.raw;
    const finalImageUrl = `${imageUrl}&fm=jpg&w=${targetWidth}&h=${targetHeight}&fit=crop`;
    if (downloadedUrls.has(finalImageUrl)) { imageIndex++; continue; }
    const imagePath = path.join(downloadDir, `image${successfulDownloads + 1}.jpg`);
    try {
      const imageResponse = await axios.get(finalImageUrl, { responseType: "stream", timeout: 15000 });
      const contentType = imageResponse.headers["content-type"];
      if (contentType && contentType.includes("image/jpeg")) {
        const writer = fs.createWriteStream(imagePath);
        await new Promise<void>((resolve, reject) => {
          imageResponse.data.pipe(writer);
          writer.on("finish", () => resolve());
          writer.on("error", reject);
        });
        downloadedUrls.add(finalImageUrl);
        successfulDownloads++;
      }
    } catch (_err) {
      // skip failed image
    }
    imageIndex++;
  }

  if (successfulDownloads === 0) {
    throw new Error("Could not download any JPG images from Unsplash with the specified dimensions.");
  }
  return Array.from(downloadedUrls);
};

export default searchImagesByUnsplash;
