import { Router } from "express";
import * as authService from "./services/auth.service";
import passport from "../../integrations/google/passport";
import { decodeToken } from "../../common/security/token.security";
import { TokenType } from "../../common/enums/enums";
import UserModel from "../../db/models/user.model";

const router = Router();

router.get("/refresh-token", authService.refreshToken);
router.post("/signup", authService.signUp);
router.post("/signin", authService.signIn);
router.get('/google', authService.initiateGoogleOAuth);
router.get('/google/callback', authService.handleGoogleOAuthCallback);

export default router;
