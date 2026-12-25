import axios from "axios";
import fs from "fs";
import path from "path";
import { env } from "../../../config/env";

export async function getWordTimestampsFromScript(absolutePath: string, transcriptionLanguage: string) {
  try {
    const response = await axios.post(env.transcriptionServiceUrl, {
      path: absolutePath,
      language: transcriptionLanguage,
    });

    const words = response.data;
    if (!words || (Array.isArray(words) && words.length === 0)) {
      throw new Error("No words returned from transcription server.");
    }

    return words;
  } catch (err: any) {
    console.error("Transcription failed:", err?.response?.data || err?.message || err);
    throw new Error("Transcription failed.");
  }
}

export const transcribeWithDeepgram = async (filePath: string, language: string) => {
  try {
    if (!env.deepgramApiKey) {
      throw new Error("DEEPGRAM_API_KEY is not configured");
    }

    const audioBuffer = fs.readFileSync(filePath);
    const filename = path.basename(filePath);

    const response = await axios.post(
      `https://api.deepgram.com/v1/listen?model=whisper&language=${language}`,
      audioBuffer,
      {
        headers: {
          Authorization: `Token ${env.deepgramApiKey}`,
          "Content-Type": `audio/${filename.split(".").pop()}`,
        },
      }
    );

    const deepgramResults = response.data;
    const words = deepgramResults?.results?.channels?.[0]?.alternatives?.[0]?.words;

    if (!words || words.length === 0) {
      console.warn("No words returned from Deepgram transcription.");
      return {};
    }

    const formattedWords: Record<string, any> = {};
    words.forEach((wordObj: any, index: number) => {
      formattedWords[index.toString()] = {
        word: wordObj.word,
        start: wordObj.start,
        end: wordObj.end,
      };
    });

    return formattedWords;
  } catch (error: any) {
    console.error("Error during Deepgram transcription:", error?.response?.data || error?.message || error);
    throw new Error(`Deepgram Transcription failed: ${error?.message || String(error)}`);
  }
};
