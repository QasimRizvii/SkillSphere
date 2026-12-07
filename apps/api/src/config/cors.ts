import type { CorsOptions } from "cors";
import { env } from "./env.js";

export function parseCorsOrigins(rawOrigins: string): string[] {
  const origins = rawOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.some((origin) => origin === "*")) {
    throw new Error("CORS_ORIGINS cannot include wildcard '*' when credentials: true is enabled");
  }

  if (env.NODE_ENV === "development" || env.NODE_ENV === "test") {
    const expanded = new Set(origins);
    for (const origin of origins) {
      if (origin.includes("://localhost")) {
        expanded.add(origin.replace("://localhost", "://127.0.0.1"));
      } else if (origin.includes("://127.0.0.1")) {
        expanded.add(origin.replace("://127.0.0.1", "://localhost"));
      }
    }
    return [...expanded];
  }

  return origins;
}

const allowedOrigins = new Set(parseCorsOrigins(env.CORS_ORIGINS));

export function createCorsOptions(origins: Iterable<string> = allowedOrigins): CorsOptions {
  const allowSet = new Set(origins);
  return {
    origin(origin, callback) {
      // Allow non-browser requests without an Origin header (e.g. curl, health probes, server-to-server)
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowSet.has(origin)) {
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
}

export const corsOptions: CorsOptions = createCorsOptions(allowedOrigins);
