import { createCanvas, loadImage, registerFont } from "canvas";
import path from "path";
import { fileURLToPath } from "url";
import { cloud } from "../../../integrations/cloudinary/cloudinary.client";
import { env } from "../../../config/env";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fontPath = path.join(__dirname, "./fonts/Lalezar-Regular.ttf");
registerFont(fontPath, { family: "Lalezar", weight: "400", style: "normal" });

export async function generateAndUploadThumbnail({
  req,
  imagePath,
  title = "Your Video Title",
}: {
  req: any;
  imagePath: string;
  title?: string;
}) {
  const width = 1280;
  const height = 720;
  const fontSize = 150;
  const maxWidth = width * 0.9;
  const lineHeight = fontSize * 1.2;

  const baseImage: any = await loadImage(imagePath);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const aspectRatio = baseImage.width / baseImage.height;
  const targetRatio = width / height;
  let sx = 0, sy = 0, sw = baseImage.width, sh = baseImage.height;

  if (aspectRatio > targetRatio) {
    sh = baseImage.height;
    sw = sh * targetRatio;
    sx = (baseImage.width - sw) / 2;
  } else {
    sw = baseImage.width;
    sh = sw / targetRatio;
    sy = (baseImage.height - sh) / 2;
  }

  ctx.drawImage(baseImage, sx, sy, sw, sh, 0, 0, width, height);
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  ctx.fillRect(0, 0, width, height);
  ctx.font = `${fontSize}px "Lalezar"`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const x = width / 2;
  const y = height / 2;
  const words = String(title).split(" ");
  const lines: string[] = [];
  let currentLine = words[0] || "";
  for (let i = 1; i < words.length; i++) {
    const testLine = `${currentLine} ${words[i]}`;
    if (ctx.measureText(testLine).width < maxWidth) currentLine = testLine;
    else {
      lines.push(currentLine);
      currentLine = words[i];
    }
  }
  if (currentLine) lines.push(currentLine);

  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => {
    const currentY = startY + i * lineHeight;
    ctx.fillStyle = "black";
    (ctx as any).globalAlpha = 0.7;
    for (let offset = 1; offset <= 5; offset++) ctx.fillText(line, x + offset, currentY + offset);
    (ctx as any).globalAlpha = 1.0;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(line, x, currentY);
  });

  const buffer = canvas.toBuffer("image/png");
  const streamifier = await import("streamifier");

  return new Promise((resolve, reject) => {
    const uploadStream = cloud.uploader.upload_stream(
      { folder: `${env.appName}/${req.user._id}/thumbnails`, resource_type: "image" },
      (error: any, uploadResult: any) => {
        if (error) return reject(error);
        resolve(uploadResult);
      }
    );
    (streamifier.default as any).createReadStream(buffer).pipe(uploadStream);
  });
}

export default generateAndUploadThumbnail;
