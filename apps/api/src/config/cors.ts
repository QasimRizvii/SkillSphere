import type { CorsOptions } from "cors";
import { env } from "./env.js";

export function parseCorsOrigins(rawOrigins: string): string[] {
  return rawOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const allowedOrigins = new Set(parseCorsOrigins(env.CORS_ORIGINS));

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests without an Origin header (e.g. curl, health probes, server-to-server)
    if (!origin) {
      callback(null, true);
      return;
    }

    if (allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Origin not allowed by CORS policy"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
  maxAge: 86_400,
};
