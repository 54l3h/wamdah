import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "url";
import axios from "axios";
import ffmpeg from "fluent-ffmpeg";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import asyncHandler from "../../common/response/async-handler";
import successResponse from "../../common/response/success-response";
import AiAvatarModel from "../../db/models/ai-avatar.model";
import { getWordTimestampsFromScript } from "../video/helpers/transcription";
import { env } from "../../config/env";

const execAsync = promisify(exec);
const generateVideoUrl = "https://api.heygen.com/v2/video/generate";
const getVideoStatusUrl = "https://api.heygen.com/v1/video_status.get";

export const retrieveAiAvatars = asyncHandler(async (_req: any, res: any) => {
  const avatars = await (AiAvatarModel as any).find({});
  return successResponse({
    res,
    status: 200,
    message: "AI Avatars retrieved successfully",
    data: avatars,
  });
});

export const generateAiAvatarWOCroma = async ({ speaker, script, timestamp, abb }: any) => {
  if (!env.heygenApiKey) throw new Error("HEYGEN_API_KEY is not configured");
  if (!speaker || !script) throw new Error("Missing required fields: speaker and script");

  const avatarData: any = await (AiAvatarModel as any).findOne({ avatarName: speaker });
  if (!avatarData) throw new Error("Invalid speaker selected.");

  const requestBody = {
    video_inputs: [
      {
        character: { type: "avatar", avatar_id: avatarData.avatarId, avatar_style: "normal" },
        voice: { type: "text", input_text: script, voice_id: avatarData.voiceId },
        background: { type: "color", value: "#00FF00" },
      },
    ],
    dimension: { width: 720, height: 1280 },
  };

  const response = await axios.post(generateVideoUrl, requestBody, {
    headers: { "Content-Type": "application/json", "X-Api-Key": env.heygenApiKey },
    timeout: 3600000,
  });

  if (response.data.error) throw new Error(response.data.error.message);
  const videoId = response.data.data.video_id;

  let statusData: any;
  let attempts = 0;
  const maxAttempts = 240;
  do {
    if (attempts >= maxAttempts) throw new Error("Video processing timeout");
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const statusRes = await axios.get(`${getVideoStatusUrl}?video_id=${videoId}`, {
      headers: { "X-Api-Key": env.heygenApiKey },
    });
    if (statusRes.data.code !== 100) throw new Error(statusRes.data.message);
    statusData = statusRes.data.data;
    attempts++;
  } while (statusData.status !== "completed");

  const videoUrl = statusData.video_url;

  const convertToMp3 = (inputPath: string, outputPath: string) =>
    new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .toFormat("mp3")
        .on("error", (err) => reject(err))
        .on("end", () => resolve(outputPath))
        .save(outputPath);
    });

  const fileName = `${speaker}_${timestamp}.mp4`;
  const mp3FileName = `${speaker}_${timestamp}.mp3`;

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const videosDir = path.resolve(__dirname, "../../../../../public/renders/aiAvatars");
  const voicesDir = path.resolve(__dirname, "../../../../../public/renders/voices");
  if (!fs.existsSync(videosDir)) fs.mkdirSync(videosDir, { recursive: true });
  if (!fs.existsSync(voicesDir)) fs.mkdirSync(voicesDir, { recursive: true });

  const outputPath = path.join(videosDir, fileName);
  const voiceOutputPath = path.join(voicesDir, mp3FileName);

  const videoStream = await axios.get(videoUrl, { responseType: "stream", timeout: 3600000 });
  await new Promise<void>((resolve, reject) => {
    const writer = fs.createWriteStream(outputPath);
    (videoStream.data as any).pipe(writer);
    writer.on("finish", () => resolve());
    writer.on("error", reject);
  });

  await convertToMp3(outputPath, voiceOutputPath);

  const outputWebm = path.join(videosDir, `${speaker}_${timestamp}.webm`);
  await execAsync(
    `ffmpeg -i "${outputPath}" -vf "chromakey=0x00FF00:0.3:0.0" -c:v libvpx -pix_fmt yuva420p -auto-alt-ref 0 "${outputWebm}" -y`
  );

  const words = await getWordTimestampsFromScript(voiceOutputPath, abb);
  const wordArray = Object.keys(words as any)
    .sort((a, b) => Number(a) - Number(b))
    .map((key) => (words as any)[key]);

  return { aiAvatarFile: `${speaker}_${timestamp}.webm`, aiAvatarVoiceFile: mp3FileName, wordArray };
};
