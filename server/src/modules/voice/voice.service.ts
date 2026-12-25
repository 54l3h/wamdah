import asyncHandler from "../../common/response/async-handler";
import successResponse from "../../common/response/success-response";
import { createVoiceOver as createVoiceOverHelper, elevenLabsVoiceOver as elevenLabsVoiceOverHelper } from "../video/helpers/voiceover.helper";

export const createVoiceOver = asyncHandler(async (req: any, res: any, next: any) => {
  const { scriptText, reference_id, format = "mp3", scriptId, language, accentOrDialect } = req.body;
  if (!scriptText) return next(new Error("Text is required", { cause: 400 } as any));

  try {
    const result = await createVoiceOverHelper({ req, scriptText, reference_id, format, scriptId, language, accentOrDialect });
    return successResponse({ res, status: 201, message: "Voiceover created successfully", data: result.voice });
  } catch (error: any) {
    return next(new Error(error?.message || "Failed to generate voiceover", { cause: 500 } as any));
  }
});

export const elevenLabsVoiceOver = elevenLabsVoiceOverHelper;
