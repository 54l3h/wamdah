import axios from "axios";
import { promises as fs } from "fs";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import msgpack5 from "msgpack5";
import { fileURLToPath } from "url";
import path from "path";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { env } from "../../../config/env";
import VoiceModel from "../../../db/models/voice.model";
import VoiceActorModel from "../../../db/models/voice-actor.model";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ensureDir = (dir: string) => {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
};

export const createVoiceOver = async ({
  req,
  scriptText,
  reference_id,
  format = "mp3",
  scriptId,
  language,
  accentOrDialect,
}: any) => {
  if (!env.fishAudioApiKey) {
    throw new Error("FISH_AUDIO_API_KEY is not configured");
  }
  if (!scriptText) {
    throw new Error("Text is required");
  }

  const msgpack = msgpack5();
  const encodedData = msgpack.encode({ text: scriptText, reference_id, format });

  const response = await axios.post(env.fishAudioApiUrl, encodedData, {
    headers: {
      Authorization: `Bearer ${env.fishAudioApiKey}`,
      "Content-Type": "application/msgpack",
    },
    responseType: "arraybuffer",
  });

  const outputDir = path.join(__dirname, "../../../../../public/renders/voices");
  ensureDir(outputDir);

  const filename = `${Date.now()}.${format}`;
  const outputFilePath = path.join(outputDir, filename);
  writeFileSync(outputFilePath, response.data);

  const actor = await (VoiceActorModel as any).findOne({ referenceId: reference_id });
  if (!actor?._id) {
    throw new Error("Voice actor not found for Fish Audio reference id");
  }

  const voice = await (VoiceModel as any).create({
    createdBy: req.user._id,
    scriptId,
    voiceoverActorId: actor._id,
    language,
    accentOrDialect,
  });

  if (!voice) {
    throw new Error("An error occurred while saving the voice in the database");
  }

  return { voice, outputFilePath };
};

export const elevenLabsVoiceOver = async ({ req, scriptText, language, accentOrDialect, scriptId }: any) => {
  if (!env.elevenLabsApiKey) {
    throw new Error("ELEVENLABS_API_KEY is not configured");
  }
  if (!scriptText) {
    throw new Error("Text is required");
  }

  const voiceoverActor = await (VoiceActorModel as any).findOne({ language, accentOrDialect });
  if (!voiceoverActor?.voiceId) {
    throw new Error("Voice actor not found for selected language/accent");
  }

  const elevenlabs = new ElevenLabsClient({ apiKey: env.elevenLabsApiKey });
  const modelId = "eleven_multilingual_v2";
  const outputFormat = "mp3_44100_128";
  const audioBuffer: any = await elevenlabs.textToSpeech.convert(voiceoverActor.voiceId, {
    text: scriptText,
    modelId,
    outputFormat,
  } as any);

  const outputDir = path.join(__dirname, "../../../../../public/renders/voices");
  await fs.mkdir(outputDir, { recursive: true });

  const filename = `${Date.now()}.mp3`;
  const outputFilePath = path.join(outputDir, filename);
  await fs.writeFile(outputFilePath, audioBuffer);

  const voice = await (VoiceModel as any).create({
    createdBy: req.user._id,
    scriptId,
    voiceoverActorId: voiceoverActor._id,
    language,
    accentOrDialect,
  });

  return { voice, outputFilePath };
};
