import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { pinoHttp } from "pino-http";
import { logger } from "../config/logger.js";

export function attachRequestId(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header("x-request-id");
  const requestId = incoming && incoming.trim().length > 0 ? incoming.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

export const requestLogger = pinoHttp({
  logger,
  genReqId(req) {
    return (req as Request).requestId ?? crypto.randomUUID();
  },
  customProps(req) {
    return {
      requestId: (req as Request).requestId,
    };
  },
  customLogLevel(_req, res, err) {
    if (res.statusCode >= 500 || err) {
      return "error";
    }
    if (res.statusCode >= 400) {
      return "warn";
    }
    return "info";
  },
});
