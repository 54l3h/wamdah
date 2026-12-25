import connectToDb from "./db/connection";
import errorHandlingMiddleware from "./common/middlewares/error-handling.middleware";
import cors from "cors";
import videoController from "./modules/video/video.controller";
import voiceController from "./modules/voice/voice.controller";
import scriptController from "./modules/script/script.controller";
import authController from "./modules/auth/auth.controller";
import aiAvatarController from "./modules/ai-avatar/ai-avatar.controller";
import userController from "./modules/user/user.controller";
import path from "node:path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import session from "express-session";
import passport from "./integrations/google/passport";
import { env } from "./config/env";
import { queue } from "./modules/video/services/video.service";
import VideoModel from "./db/models/video.model";

const bootstrap = async (app: any, express: any) => {
  const rendersDir = path.resolve("renders");

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  // Static assets
  app.use("/renders", express.static(rendersDir));
  app.use("/public", express.static(path.join(__dirname, "../../public")));

  app.use(
    session({
      secret: env.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: { secure: false },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  app.use(express.json());
  app.use(cors({ origin: env.corsOrigin === "*" ? "*" : env.corsOrigin }));
  app.use(morgan("dev"));
  app.use(cookieParser());

  // Render job status (used by frontend polling)
  app.get("/api/renders/:jobId", async (req: any, res: any) => {
    const jobId = req.params.jobId;
    const job = queue.jobs.get(jobId);

    if (!job) {
      return res.status(404).json({ error: "Invalid JobId" });
    }

    let video: any = null;
    if (job.status === "completed") {
      video = await VideoModel.findOne({ jobId }).select("-thumbnailUrl");
    }

    res.json({
      status: job.status,
      progress: "progress" in job ? (job as any).progress * 100 : job.status === "completed" ? 100 : 0,
      video,
    });
  });

  // Legacy/static videos path (if used by older flows)
  app.use("/videos", express.static(path.join(__dirname, "../videos")));

  app.use("/api/auth", authController);
  app.use("/api/videos", videoController);
  app.use("/api/voices", voiceController);
  app.use("/api/scripts", scriptController);
  app.use("/api/aiAvatar", aiAvatarController);
  app.use("/api/user", userController);

  app.use(errorHandlingMiddleware);

  await connectToDb();
};

export default bootstrap;
