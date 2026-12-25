import { Router } from "express";
import * as voiceService from "./voice.service";
import authentication from "../../common/middlewares/authentication.middleware";

const router = Router();

router.post("/create-voice-over", authentication(), voiceService.createVoiceOver);

export default router;
