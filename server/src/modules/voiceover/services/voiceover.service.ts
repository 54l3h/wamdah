import asyncHandler from "../../../utils/response/error.response";
import successResponse from "../../../utils/response/success.response";
import { createVoiceOver as createVoiceOverHelper, elevenLabsVoiceOver as elevenLabsVoiceOverHelper } from "../../video/helpers/voiceover";

// HTTP handler: creates a voiceover (Fish Audio path) and returns the saved DB record.
export const createVoiceOver = asyncHandler(async (req: any, res: any, next: any) => {
  const { scriptText, reference_id, format = "mp3", scriptId, language, accentOrDialect } = req.body;

  if (!scriptText) {
    return next(new Error("Text is required", { cause: 400 } as any));
  }

  try {
    const result = await createVoiceOverHelper({
      req,
      scriptText,
      reference_id,
      format,
      scriptId,
      language,
      accentOrDialect,
    });

    return successResponse({
      res,
      status: 201,
      message: "Voiceover created successfully",
      data: result.voice,
    });
  } catch (error: any) {
    console.error("Voiceover Error:", error);
    return next(new Error(error?.message || "Failed to generate voiceover", { cause: 500 } as any));
  }
});

// Helper re-export for internal callers (kept for compatibility).
export const elevenLabsVoiceOver = elevenLabsVoiceOverHelper;
