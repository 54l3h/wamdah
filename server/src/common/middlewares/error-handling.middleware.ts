import { env } from "../../config/env";

const errorHandlingMiddleware = (error: any, _req: any, res: any, _next: any) => {
  if (res.headersSent) {
    return;
  }

  const status = error?.cause && Number.isInteger(error.cause) ? error.cause : (error?.statusCode || 500);

  if (env.nodeEnv === "development") {
    return res.status(status).json({
      success: false,
      message: error?.message || "Internal server error",
      error,
      stack: error?.stack,
    });
  }

  return res.status(status).json({
    success: false,
    message: error?.message || "Internal server error",
  });
};

export default errorHandlingMiddleware;
