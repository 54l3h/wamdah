import { GoogleGenerativeAI } from "@google/generative-ai";
import asyncHandler from "../../../common/response/async-handler";
import successResponse from "../../../common/response/success-response";
import ScriptModel from "../../../db/models/script.model";
import searchImagesByUnsplash from "../../../integrations/image-collector/unsplash-image-collector";
import { scrapeText } from "../../video/helpers/scraper";
import { env } from "../../../config/env";

const getGeminiModel = () => {
  if (!env.geminiApiKey) throw new Error("GEMINI_API_KEY is not configured");
  const genAI = new GoogleGenerativeAI(env.geminiApiKey);
  return genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
};

export const generateScript4Product = asyncHandler(async (req: any, res: any, next: any) => {
  const { url, language, accentOrDialect } = req.body;
  if (!url) return next(new Error("url is required", { cause: 400 } as any));

  const model = getGeminiModel();
  const scrapedText = await scrapeText(url);

  const prompt = `
  Generate a short, impactful advertising video script for a product.

  Product Information:
  ${scrapedText}

  Language: ${language || "English"}${accentOrDialect ? ` (${accentOrDialect})` : ""}.

  Script Requirements:
  - Length: Strictly between 250 and 300 characters.
  - Focus: Highlight the product's benefits or unique selling points.
  - Tone: Engaging, persuasive, and positive.
  - Style: Natural, conversational, and suitable for a quick online ad.
  - Format: Plain text only, no formatting or additional explanations.
  - Ending: Conclude with a strong, memorable call to action or a compelling statement about the product.
  - Output only the script text.
  `;

  const scriptResult = await model.generateContent(prompt);
  const generatedScript = scriptResult.response.text().trim();

  const keywordPrompt = `
The following is a video script:

"${generatedScript}"

Task:
1. If the script is in Arabic, translate it to English.
2. Identify one single keyword (or at most 2 words) that best represents the central topic of the script.
3. Return ONLY that keyword, without any explanation or punctuation.
`;

  const result = await model.generateContent(keywordPrompt);
  const keyword = result.response.text().trim().replace(/[".]/g, "");

  if (env.unsplashAccessKey) {
    try {
      await searchImagesByUnsplash(keyword, "advertising");
    } catch (e) {
      console.warn("Image prefetch failed:", e);
    }
  }

  return successResponse({
    res,
    status: 201,
    message: "Script generated successfully",
    data: { generatedScript, title: keyword },
  });
});

export const generateScriptUsingGimini = asyncHandler(async (req: any, res: any, next: any) => {
  const { type, userPrompt, language } = req.body;
  const model = getGeminiModel();

  const typePrompts: Record<string, string> = {
    motivational: "Create an uplifting and motivating script to inspire the audience.",
    educational: "Write an informative and concise script to explain a concept clearly to a general audience.",
    tech: "Create a script that simplifies a technical topic, making it engaging and easy to understand.",
  };

  const typePrompt = typePrompts[type];
  if (!typePrompt) return next(new Error("Invalid video type", { cause: 400 } as any));
  if (!userPrompt) return next(new Error("userPrompt is required", { cause: 400 } as any));

  const fullPrompt = `
    ${typePrompt}
    The content for this video is: ${userPrompt}
    Please structure the script as follows:
    - Output should be plain text with sentences separated by a ".".
    - Break the content into short, easy-to-read sentences that fit within 1 second when spoken.
    - Sentences should consists of 3 words only not less than 3 words.
    - Use natural, engaging language, as if speaking directly to the audience.
    - Avoid long sentences, complex phrases, or unnecessary punctuation.
    - Ensure the script flows naturally and smoothly, without line breaks or section titles.
    - End with a clear and actionable sentence that encourages engagement.
    - All the script should be in ${language || "English"}.
  `;

  const result = await model.generateContent({ contents: [{ role: "user", parts: [{ text: fullPrompt }] }] } as any);
  const scriptText = result.response.text().trim();

  const script = await (ScriptModel as any).create({
    title: String(userPrompt).slice(0, 80),
    content: scriptText,
    createdBy: req.user._id,
    generatedByAi: true,
  });

  return successResponse({
    res,
    status: 201,
    message: "Script generated successfully",
    data: { script },
  });
});
