import {
  makeCancelSignal,
  renderMedia,
  selectComposition,
} from "@remotion/renderer";
import { randomUUID } from "node:crypto";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "url";
import { env } from "../config/env";
import uploadToCloud from "../modules/video/helpers/uploadToCloud";
import VideoModel from "../db/models/Video.model";
import { generateAiAvatarWOCroma } from "../modules/aiAvatar/services/aiAvatar.service";
import generateAndUploadThumbnail from "../modules/video/helpers/generateAndUploadThumbnail";

interface JobData {
  abb?: any;
  fontFamily?: any;
  speaker?: any;
  req: any;
  script?: any;
  timestamp?: any;
  aiAvatarFile?: any;
  type?: any;
  title: any;
  scriptId?: any;
  language?: any;
  accentOrDialect?: any;
  voiceId?: any;
  startTime?: number;
  voiceFile?: any;
  words?: any;
  voiceoverUrl?: any;
  titleText?: string;
  localFilePath?: string;
}

type JobState =
  | {
      status: "queued";
      data: JobData;
      cancel: () => void;
    }
  | {
      status: "in-progress";
      progress: number;
      data: JobData;
      cancel: () => void;
    }
  | {
      status: "completed";
      videoUrl: string;
      data: JobData;
    }
  | {
      status: "failed";
      error: Error;
      data: JobData;
    };

const compositionId = "RenderingComponent";

export const makeRenderQueue = ({
  port,
  serveUrl,
  rendersDir,
}: {
  port: number;
  serveUrl: string;
  rendersDir: string;
}) => {
  const jobs = new Map<string, JobState>();
  let queue: Promise<unknown> = Promise.resolve();

  const processRender = async (jobId: string) => {
    const job = jobs.get(jobId);
    if (!job) {
      throw new Error(`Render job ${jobId} not found`);
    }

    const { cancel, cancelSignal } = makeCancelSignal();

    jobs.set(jobId, {
      progress: 0,
      status: "in-progress",
      cancel,
      data: job.data,
    });

    try {
      const outputLocation = path.join(rendersDir, `${jobId}.mp4`);

      if (job.data.speaker) {
        const aiAvatarResponse = await generateAiAvatarWOCroma({
          req: job.data.req,
          speaker: job.data.speaker,
          script: job.data.script,
          timestamp: job.data.timestamp,
          abb: job.data.abb,
          language: job.data.language,
        } as any);
        job.data.words = (aiAvatarResponse as any).wordArray;
      }

      const assetsPath = `${env.publicBaseUrl}/public`;

      const inputProps = {
        titleText: job.data.titleText,
        voiceFile: job.data.voiceFile,
        aiAvatarFile: job.data.aiAvatarFile,
        speaker: job.data.speaker,
        script: job.data.script,
        words: job.data.words,
        type: job.data.type,
        timestamp: job.data.timestamp,
        fontFamily: job.data.fontFamily,
        assetsPath,
      };

      const composition = await selectComposition({
        serveUrl,
        id: compositionId,
        inputProps,
      });

      const concurrency = Math.max(1, (os.cpus()?.length || 2) - 2);

      await renderMedia({
        concurrency,
        chromiumOptions: {
          gl: "angle",
        },
        cancelSignal,
        serveUrl,
        composition,
        inputProps,
        codec: "h264",
        onProgress: (progress) => {
          console.info(`${jobId} render progress:`, progress.progress);
          jobs.set(jobId, {
            progress: progress.progress,
            status: "in-progress",
            cancel,
            data: job.data,
          });
        },
        outputLocation,
      });

      const cloudUploadResult: any = await uploadToCloud({
        req: job.data.req,
        title: job.data.title,
        localFilePath: outputLocation,
      });
      console.log("uploaded", cloudUploadResult?.secure_url || cloudUploadResult);

      const durationInSeconds = Math.round(cloudUploadResult.duration || 0);

      const video = await VideoModel.create({
        jobId,
        createdBy: job.data.req.user._id,
        title: job.data.title,
        videoSource: cloudUploadResult,
        scriptId: job.data.scriptId,
        duration: durationInSeconds,
        language: job.data.language,
        accentOrDialect: job.data.accentOrDialect,
        ...(job.data.voiceId && { voiceId: job.data.voiceId }),
      });

      if (job.data.startTime) {
        const howLongItTookMs = Date.now() - job.data.startTime;
        const totalSeconds = Math.floor(howLongItTookMs / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        console.log(`Render+upload time: ${minutes}m ${seconds}s`);
      }

      jobs.set(jobId, {
        status: "completed",
        videoUrl: `${env.publicBaseUrl}/renders/${jobId}.mp4`,
        data: job.data,
      });

      const __filename = fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);

      if (!job.data.type) {
        job.data.type = "advertising";
      }

      const imagePath = path.resolve(__dirname, `../../../public/templates/${job.data.type}/image1.jpg`);
      try {
        const thumbnailResult: any = await generateAndUploadThumbnail({
          req: job.data.req,
          imagePath,
          title: job.data.title,
        });

        if (thumbnailResult?.secure_url) {
          video.thumbnailUrl = thumbnailResult.secure_url;
          await video.save();
        }
      } catch (thumbError) {
        console.warn("Thumbnail generation failed:", thumbError);
      }
    } catch (error) {
      console.error(error);
      jobs.set(jobId, {
        status: "failed",
        error: error as Error,
        data: job.data,
      });
    }
  };

  const queueRender = async ({ jobId, data }: { jobId: string; data: JobData }) => {
    jobs.set(jobId, {
      status: "queued",
      data,
      cancel: () => {
        jobs.delete(jobId);
      },
    });

    queue = queue.then(() => processRender(jobId)).catch((err) => {
      console.error("Render queue error:", err);
    });
  };

  function createJob(data: JobData) {
    const jobId = randomUUID();
    queueRender({ jobId, data });
    return jobId;
  }

  return {
    createJob,
    jobs,
  };
};
