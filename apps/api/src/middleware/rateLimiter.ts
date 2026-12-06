import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

function rateLimitResponse(message: string) {
  return {
    success: false,
    message,
    data: null,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message,
    },
    timestamp: new Date().toISOString(),
  };
}

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: rateLimitResponse("Too many requests, please try again later."),
});

export function createAuthRateLimiter(maxRequests = env.AUTH_RATE_LIMIT_MAX_REQUESTS) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: maxRequests,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    message: rateLimitResponse(
      "Too many authentication attempts. Please wait before trying again.",
    ),
  });
}

export const authRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: rateLimitResponse("Too many authentication attempts. Please wait before trying again."),
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => req.auth?.userId ?? req.ip ?? "anonymous",
  skip: () => env.NODE_ENV === "test",
  message: rateLimitResponse(
    "Too many AI requests per minute. Please pause briefly and try again.",
  ),
});
