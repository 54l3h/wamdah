import { Router } from "express";
import authentication from "../../middlewares/authentication.middleware";
import asyncHandler from "../../utils/response/error.response";
import successResponse from "../../utils/response/success.response";
import * as aiAvatarService from "./services/aiAvatar.service";

const router = Router();

router.post(
  "/generate-ai-avatar",
  authentication(),
  asyncHandler(async (req: any, res: any, next: any) => {
    const { speaker, script, timestamp, language } = req.body;
    if (!speaker || !script) return next(new Error("speaker and script are required", { cause: 400 } as any));
    const abb = language === "english" ? "en" : "ar";
    const data = await aiAvatarService.generateAiAvatarWOCroma({
      speaker,
      script,
      timestamp: timestamp || Date.now(),
      abb,
      language,
    });
    return successResponse({ res, status: 200, message: "AI avatar generated successfully", data });
  })
);

router.get("/listing", authentication(), aiAvatarService.retrieveAiAvatars);

export default router;
