import axios from "axios";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "url";
import { env } from "../../config/env";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const downloadDir = path.resolve(__dirname, "../../../../public/templates/advertising");

// Legacy Google Custom Search image collector (optional).
const searchImages = async (query: string) => {
  const apiKey = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_CX;
  if (!apiKey || !cx) {
    console.warn("[google-image-collector] GOOGLE_CSE_API_KEY/GOOGLE_CSE_CX not configured; skipping image download.");
    return [];
  }

  const url = `https://www.googleapis.com/customsearch/v1?q=${encodeURIComponent(query)}&searchType=image&key=${apiKey}&cx=${cx}`;
  const response = await axios.get(url);
  const images = response.data.items || [];
  if (!images.length) throw new Error("No images found.");

  if (!fs.existsSync(downloadDir)) fs.mkdirSync(downloadDir, { recursive: true });

  const downloadedUrls = new Set<string>();
  let successfulDownloads = 0;
  let imageIndex = 0;

  while (successfulDownloads < 3 && imageIndex < images.length) {
    const imageUrl = images[imageIndex].link;
    if (downloadedUrls.has(imageUrl)) { imageIndex++; continue; }
    const imagePath = path.join(downloadDir, `image${successfulDownloads + 1}.jpg`);
    try {
      const imageResponse = await axios.get(imageUrl, { responseType: "stream", timeout: 5000 });
      const contentType = imageResponse.headers["content-type"];
      if (contentType && contentType.includes("image/jpeg")) {
        const writer = fs.createWriteStream(imagePath);
        await new Promise<void>((resolve, reject) => {
          imageResponse.data.pipe(writer);
          writer.on("finish", () => resolve());
          writer.on("error", reject);
        });
        downloadedUrls.add(imageUrl);
        successfulDownloads++;
      }
    } catch (_err) {
      // skip
    }
    imageIndex++;
  }
  return Array.from(downloadedUrls);
};

export default searchImages;
