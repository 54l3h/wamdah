import dotenv from "dotenv";
import path from "node:path";

// Load environment variables. Prefer a project-root .env, but also support legacy locations.
dotenv.config();
dotenv.config({ path: path.resolve("server/src/config/.env") });

const toNumber = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: toNumber(process.env.PORT, 3000),
  appName: process.env.APP_NAME || "Wamdah",
  dbUrl: process.env.DB_URL || "",
  sessionSecret: process.env.SESSION_SECRET || "change-me-in-production",
  frontendUrl: process.env.FRONTEND_URL || "http://127.0.0.1:4200",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://localhost:${toNumber(process.env.PORT, 3000)}`,
  corsOrigin: process.env.CORS_ORIGIN || "*",

  // Auth
  accessTokenSecret:
    process.env.ACCESS_TOKEN_SECRET ||
    process.env.ACCESS_TOKEN_SK ||
    "",
  refreshTokenSecret:
    process.env.REFRESH_TOKEN_SECRET ||
    process.env.REFRESH_TOKEN_SK ||
    "",

  // Google OAuth / YouTube
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  googleRedirectUri:
    process.env.GOOGLE_REDIRECT_URI ||
    "http://localhost:3000/api/auth/google/callback",

  // AI / media providers
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  groqApiKey: process.env.GROQ_API_KEY || "",
  elevenLabsApiKey: process.env.ELEVENLABS_API_KEY || "",
  fishAudioApiKey: process.env.FISH_AUDIO_API_KEY || "",
  fishAudioApiUrl: process.env.FISH_AUDIO_API_URL || "https://api.fish.audio/v1/tts",
  heygenApiKey: process.env.HEYGEN_API_KEY || "",
  deepgramApiKey: process.env.DEEPGRAM_API_KEY || "",
  unsplashAccessKey: process.env.UNSPLASH_ACCESS_KEY || "",

  // Transcription service
  transcriptionServiceUrl:
    process.env.TRANSCRIPTION_SERVICE_URL || "http://localhost:8000/transcribe",

  // Cloudinary
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",

  // Mail
  mailerUser: process.env.MAILER_USER || "",
  mailerPassword: process.env.MAILER_PASSWORD || "",
};

export function assertRequiredEnv() {
  const missing: string[] = [];
  if (!env.dbUrl) missing.push("DB_URL");
  if (!env.accessTokenSecret) missing.push("ACCESS_TOKEN_SECRET");
  if (!env.refreshTokenSecret) missing.push("REFRESH_TOKEN_SECRET");

  if (missing.length) {
    console.warn(
      `[config] Missing environment variables: ${missing.join(", ")}. ` +
        "The server may fail for features that depend on them."
    );
  }
}
