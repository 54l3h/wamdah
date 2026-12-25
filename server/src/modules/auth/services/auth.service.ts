import asyncHandler from "../../../common/response/async-handler";
import UserModel from "../../../db/models/user.model";
import successResponse from "../../../common/response/success-response";
import { TokenType } from "../../../common/enums/enums";
import { compareHash } from "../../../common/security/hash.security";
import { generateTokens, decodeToken } from "../../../common/security/token.security";
import { emailEvent } from "../../../integrations/email/email.event";
import passport from "../../../integrations/google/passport";
import { env } from "../../../config/env";

const issueTokens = async (user: any) => {
  return generateTokens({
    payload: { _id: user._id, role: user.role },
    accessTokenSK: env.accessTokenSecret,
    refreshTokenSK: env.refreshTokenSecret,
    tokenType: [TokenType.ACCESS, TokenType.REFRESH],
  });
};

export const signUp = asyncHandler(async (req: any, res: any, next: any) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return next(new Error("All inputs are required to signup", { cause: 409 } as any));
  }
  const user = await UserModel.findOne({ email, deletedAt: { $exists: false } });
  if (user) {
    return next(new Error("Email already exists", { cause: 409 } as any));
  }

  const newUser = await UserModel.create({ name, email, password });
  emailEvent.emit("sendWelcome", { email, name });
  const tokens = await issueTokens(newUser);
  return successResponse({
    res,
    status: 201,
    message: "Account created successfully.",
    data: { tokens },
  });
});

export const signIn = asyncHandler(async (req: any, res: any, next: any) => {
  const { email, password } = req.body;
  const user = await UserModel.findOne({ email, deletedAt: { $exists: false } });
  if (!user) {
    return next(new Error("User not found", { cause: 404 } as any));
  }
  const isMatch = await compareHash({ plaintext: password, encryptedText: user.password });
  if (!isMatch) {
    return next(new Error("Invalid credentials", { cause: 400 } as any));
  }
  const tokens = await issueTokens(user);
  return successResponse({
    res,
    status: 200,
    message: "Logged in successfully",
    data: { tokens },
  });
});

export const refreshToken = asyncHandler(async (req: any, res: any, next: any) => {
  const { authorization } = req.headers;
  if (!authorization) {
    return next(new Error("Authorization header is required", { cause: 401 } as any));
  }

  const user = await decodeToken({ authorization, tokenType: TokenType.REFRESH });
  if (!user || !user._id || !user.role) {
    return next(new Error("Invalid or expired refresh token", { cause: 401 } as any));
  }

  const tokens = await issueTokens(user);
  return successResponse({
    res,
    status: 200,
    message: "Tokens refreshed successfully",
    data: { tokens },
  });
});

export const initiateGoogleOAuth = [
  asyncHandler(async (req: any, _res: any, next: any) => {
    const platformAccessToken = req.query.platform_access_token;
    if (!platformAccessToken) {
      return next(new Error("Platform access token is required", { cause: 400 } as any));
    }

    try {
      const decoded = await decodeToken({
        authorization: platformAccessToken as string,
        tokenType: TokenType.ACCESS,
      });

      if (!decoded?._id) {
        return next(new Error("Invalid platform access token", { cause: 401 } as any));
      }

      req.platformUserId = decoded._id;
      next();
    } catch (_error) {
      return next(new Error("Invalid platform access token", { cause: 401 } as any));
    }
  }),

  (req: any, res: any, next: any) => {
    (passport.authenticate as any)("google", {
      scope: [
        "profile",
        "email",
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube",
      ],
      accessType: "offline",
      prompt: "consent",
      state: req.platformUserId,
    })(req, res, next);
  },
];

export const handleGoogleOAuthCallback = asyncHandler(async (req: any, res: any, next: any) => {
  (passport.authenticate as any)("google", { session: false }, async (err: any, googleUser: any) => {
    const FRONTEND_URL = env.frontendUrl;
    try {
      if (err || !googleUser) {
        console.error("Google OAuth error:", err || "No user returned");
        return res.redirect(`${FRONTEND_URL}/login?error=google_auth_failed`);
      }

      const userId = req.query.state;
      if (!userId) {
        return res.redirect(`${FRONTEND_URL}/login?error=invalid_state`);
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return res.redirect(`${FRONTEND_URL}/login?error=user_not_found`);
      }

      user.googleTokens = {
        access_token: (googleUser as any).accessToken || (googleUser as any).googleTokens?.access_token,
        refresh_token: (googleUser as any).refreshToken || (googleUser as any).googleTokens?.refresh_token,
      };

      await user.save();
      res.redirect(`${FRONTEND_URL}/dashboard?google_auth=success`);
    } catch (error) {
      console.error("Google OAuth callback error:", error);
      res.redirect(`${FRONTEND_URL}/login?error=server_error`);
    }
  })(req, res, next);
});
