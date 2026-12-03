import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { sendError } from "../utils/apiResponse.js";
import { AppError } from "../utils/appError.js";

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.error({ err, requestId: req.requestId }, "Non-operational AppError encountered");
    }

    sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  // Handle CORS policy rejections safely
  if (err instanceof Error && err.message === "Origin not allowed by CORS policy") {
    sendError(res, {
      statusCode: 403,
      code: "CORS_FORBIDDEN",
      message: "Origin is not permitted by CORS policy",
    });
    return;
  }

  // Handle Multer upload errors safely
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      sendError(res, {
        statusCode: 400,
        code: "FILE_TOO_LARGE",
        message: "Uploaded file exceeds the maximum allowed size of 5 MB",
      });
      return;
    }

    sendError(res, {
      statusCode: 400,
      code: "INVALID_UPLOAD",
      message: err.message,
    });
    return;
  }

  // Handle malformed JSON bodies
  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    sendError(res, {
      statusCode: 400,
      code: "INVALID_JSON",
      message: "Malformed JSON request body",
    });
    return;
  }

  const errorMessage = err instanceof Error ? err.message : "Unknown unexpected error";
  logger.error({ err: errorMessage, requestId: req.requestId }, "Unhandled application error");

  sendError(res, {
    statusCode: 500,
    code: "INTERNAL_SERVER_ERROR",
    message: env.NODE_ENV === "production" ? "An unexpected internal error occurred" : errorMessage,
  });
}
