import VideoModel from "../../../db/models/video.model";
import asyncHandler from "../../../common/response/async-handler";
import successResponse from "../../../common/response/success-response";
import { cloud } from "../../../integrations/cloudinary/cloudinary.client";
import UserModel from "../../../db/models/user.model";
import { emailEvent } from "../../../integrations/email/email.event";
import CreditTransactionModel from "../../../db/models/credit-transaction.model";
import { compareHash } from "../../../common/security/hash.security";
import { generateTokens } from "../../../common/security/token.security";
import { TokenType } from "../../../common/enums/enums";
import { google } from "googleapis";
import axios from "axios";
import { env } from "../../../config/env";

export const getUserVideos = asyncHandler(async (req: any, res: any, next: any) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 9;
  const skip = (page - 1) * limit;

  try {
    const videos = await (VideoModel as any).find({ createdBy: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    if (!videos.length && page === 1) {
      return next(new Error("No videos to display.", { cause: 404 } as any));
    }

    const totalVideos = await (VideoModel as any).countDocuments({ createdBy: req.user._id });
    const totalPages = Math.ceil(totalVideos / limit);

    return successResponse({
      res,
      status: 200,
      message: "User's videos retrieved successfully.",
      data: { videos, currentPage: page, totalPages, totalItems: totalVideos },
    });
  } catch (error: any) {
    next(new Error(`Failed to get videos: ${error.message}`, { cause: 500 } as any));
  }
});

export const renameVideoTitle = asyncHandler(async (req: any, res: any, next: any) => {
  const { videoId, newTitle } = req.body;
  const video = await (VideoModel as any).findById(videoId);
  if (!video) return next(new Error("Video not found"));

  const oldPublicId = video.videoSource.public_id;
  const folderPath = oldPublicId.split("/").slice(0, -1).join("/");
  const newPublicId = `${folderPath}/${newTitle}`;
  const result: any = await cloud.uploader.rename(oldPublicId, newPublicId, {
    resource_type: "video",
    overwrite: true,
  });

  video.videoSource.public_id = result.public_id;
  video.videoSource.secure_url = result.secure_url;
  video.title = newTitle;
  await video.save();

  return successResponse({
    res,
    status: 200,
    message: "Video renamed successfully",
    data: { video },
  });
});

export const getUserDashboard = asyncHandler(async (req: any, res: any) => {
  const user = await (UserModel as any).findById(req.user._id).select("name aiCredits");
  const videos = await (VideoModel as any).find({ createdBy: req.user._id }).sort({ createdAt: -1 }).limit(9);
  const videosCount = await (VideoModel as any).find({ createdBy: req.user._id }).countDocuments();
  return successResponse({
    res,
    status: 200,
    message: "User's data retrieved successfully",
    data: { name: user?.name, aiCredits: user?.aiCredits, videosCount, videos },
  });
});

export const downloadVideo = asyncHandler(async (req: any, res: any, next: any) => {
  const { videoId } = req.body;
  const video = await (VideoModel as any).findById(videoId);
  if (!video) return next(new Error("Video not found"));
  const videoUrl = video.videoSource.secure_url;
  res.setHeader("Content-Disposition", `attachment; filename="${video.title}.mp4"`);
  return res.redirect(videoUrl);
});

export const getUserProfile = asyncHandler(async (req: any, res: any) => {
  const user = await (UserModel as any).findById(req.user._id).select("name email aiCredits");
  const payments = await (CreditTransactionModel as any).find({ userId: user?._id }).select(
    "credits egpAmount paymentProvider paymentReference status createdAt -_id"
  );
  return successResponse({
    res,
    status: 200,
    message: "User's profile retrieved successfully",
    data: { user, payments },
  });
});

export const purchaseCredits = asyncHandler(async (req: any, res: any, next: any) => {
  const { credits } = req.body;
  if (typeof credits !== "number" || credits <= 0) {
    return next(new Error("Credits must be a positive number."));
  }
  const egpAmount = credits * 2;
  const user = await (UserModel as any).findByIdAndUpdate(req.user._id, { $inc: { aiCredits: credits } }, { new: true });
  const paymentReference = `PAY-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  await (CreditTransactionModel as any).create({
    userId: req.user._id,
    credits,
    egpAmount,
    paymentReference,
    status: "Success",
  });
  emailEvent.emit("sendPurchaseConfirmation", { email: user?.email, name: user?.name, credits });
  return successResponse({ res, status: 200, message: "AI credits added successfully" });
});

export const changePassword = asyncHandler(async (req: any, res: any, next: any) => {
  const { oldPassword, newPassword, confirmPassword } = req.body;
  if (!oldPassword || !newPassword || !confirmPassword) {
    return next(new Error("Please provide all required fields"));
  }

  const user = await (UserModel as any).findById(req.user._id);
  if (!user) return next(new Error("User not found"));

  const isCorrect = await compareHash({ encryptedText: user.password, plaintext: oldPassword });
  if (!isCorrect) return next(new Error("The old password is incorrect"));
  if (newPassword !== confirmPassword) {
    return next(new Error("The new password and confirm password do not match"));
  }

  await (UserModel as any).findByIdAndUpdate(req.user._id, { password: newPassword });

  const tokens = await generateTokens({
    payload: { _id: req.user._id, role: req.user.role },
    accessTokenSK: env.accessTokenSecret,
    refreshTokenSK: env.refreshTokenSecret,
    tokenType: [TokenType.ACCESS, TokenType.REFRESH],
  });

  return successResponse({
    res,
    status: 200,
    message: "Password updated successfully",
    data: { tokens },
  });
});

export const subscribeToNewsLetter = asyncHandler(async (req: any, res: any) => {
  const { email } = req.body;
  emailEvent.emit("subscribe", { email });
  return successResponse({ res, status: 200, message: "Subscribed successfully" });
});

export const publishOnYoutube = asyncHandler(async (req: any, res: any) => {
  try {
    const { videoId } = req.body;
    if (!videoId) return res.status(400).send("Missing videoId");

    if (!env.googleClientId || !env.googleClientSecret) {
      return res.status(500).send("Google OAuth is not configured on the server.");
    }

    const user: any = await (UserModel as any).findById(req.user._id);
    const googleTokens = user?.googleTokens;
    if (!googleTokens?.access_token || !googleTokens?.refresh_token) {
      return res.status(400).send("Missing Google access token. Please connect your Google account properly to publish videos.");
    }

    const oauth2Client = new google.auth.OAuth2(env.googleClientId, env.googleClientSecret, env.googleRedirectUri);
    oauth2Client.setCredentials({
      access_token: googleTokens.access_token,
      refresh_token: googleTokens.refresh_token,
    });

    oauth2Client.on("tokens", async (tokens) => {
      if (tokens.refresh_token) user.googleTokens.refresh_token = tokens.refresh_token;
      if (tokens.access_token) user.googleTokens.access_token = tokens.access_token;
      await user.save();
    });

    const youtube = google.youtube({ version: "v3", auth: oauth2Client });
    const video: any = await (VideoModel as any).findById(videoId);
    const videoUrl = video?.videoSource?.secure_url;
    if (!videoUrl) return res.status(404).send("Video not found");

    const videoStream = await axios({ method: "get", url: videoUrl, responseType: "stream" });
    const response = await youtube.videos.insert({
      part: ["snippet", "status"],
      requestBody: {
        snippet: { title: `${video.title}` },
        status: { privacyStatus: "public" },
      },
      media: { body: (videoStream as any).data },
    } as any);

    return res.status(200).send({ message: "Video published successfully", videoId: (response as any).data.id });
  } catch (error: any) {
    if (error?.response?.data?.error) {
      const apiError = error.response.data.error;
      if (apiError === "invalid_grant" || error.response.status === 401) {
        const user: any = await (UserModel as any).findById(req.user._id);
        if (user) {
          user.googleTokens = {};
          await user.save();
        }
        return res.status(401).send("Your Google account link has expired or been revoked. Please re-link your Google account.");
      }
    }
    return res.status(500).send("Error publishing video");
  }
});
