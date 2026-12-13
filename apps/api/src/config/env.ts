import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nonEmptyStringSchema } from "@skillsphere/validation";
import dotenv from "dotenv";
import { z } from "zod";
import { resolveAndValidateRazorpayConfig } from "../integrations/payments/razorpayConfig.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from app root or monorepo root if present (never overrides explicit runtime env vars)
const candidateEnvPaths = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(__dirname, "../../../.env"),
  path.resolve(__dirname, "../../../../.env"),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
    break;
  }
}

const TEST_ONLY_SECRET_FALLBACK = "test_only_insecure_fallback_secret_do_not_use_in_prod_32chars";

function secretSchema(fieldName: string) {
  return z
    .string()
    .trim()
    .min(32, `${fieldName} must be at least 32 characters`)
    .refine((value) => !value.startsWith("replace_with_"), {
      message: `${fieldName} must not use an example placeholder value`,
    });
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_URL: z.string().url().default("http://localhost:5173"),
  API_URL: z.string().url().default("http://localhost:4000"),
  MONGODB_URI: z.string().trim().optional().default(""),
  MONGODB_DB_NAME: nonEmptyStringSchema.default("skillsphere_ai"),
  REDIS_URL: z.string().trim().optional().default("redis://localhost:6379"),
  AI_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  AI_SERVICE_INTERNAL_SECRET: z
    .string()
    .trim()
    .min(16)
    .default("dev_only_internal_ai_service_secret_min_32_chars"),
  LIVE_VIDEO_PROVIDER: z.enum(["sandbox", "jitsi", "livekit", "daily"]).default("sandbox"),
  LIVE_VIDEO_BASE_URL: z.string().url().default("https://meet.skillsphere.local"),
  LIVE_VIDEO_ROOM_SECRET: z
    .string()
    .trim()
    .min(16)
    .default("dev_only_live_video_room_signing_secret_32"),
  RAZORPAY_ENABLED: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((value) => value === "true"),
  RAZORPAY_MODE: z.enum(["test", "live"]).optional().default("test"),
  RAZORPAY_KEY_ID: z.string().trim().optional().default(""),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(""),
  PAYMENT_PROVIDER: z.enum(["sandbox", "razorpay", "stripe"]).default("sandbox"),
  PAYMENT_KEY_ID: z.string().trim().default("sandbox_key_id"),
  PAYMENT_KEY_SECRET: z
    .string()
    .trim()
    .min(16)
    .default("dev_only_payment_gateway_secret_min_32_chars"),
  PAYMENT_WEBHOOK_SECRET: z
    .string()
    .trim()
    .min(16)
    .default("dev_only_payment_webhook_secret_min_32_chars"),
  JWT_ACCESS_SECRET: secretSchema("JWT_ACCESS_SECRET"),
  JWT_REFRESH_SECRET: secretSchema("JWT_REFRESH_SECRET"),
  SESSION_SECRET: secretSchema("SESSION_SECRET"),
  JWT_ACCESS_EXPIRES_IN: z.string().trim().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().trim().default("7d"),
  COOKIE_DOMAIN: z.string().trim().optional().default(""),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(20),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  BODY_LIMIT: z.string().default("1mb"),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const effectiveEnv: NodeJS.ProcessEnv = { ...source };
  const nodeEnv = effectiveEnv.NODE_ENV ?? "development";

  if (nodeEnv === "test") {
    effectiveEnv.JWT_ACCESS_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_access`;
    effectiveEnv.JWT_REFRESH_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_refresh`;
    effectiveEnv.SESSION_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_session`;
    effectiveEnv.AI_SERVICE_INTERNAL_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_ai_internal`;
    effectiveEnv.LIVE_VIDEO_ROOM_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_live_video`;
    effectiveEnv.PAYMENT_KEY_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_pay_key`;
    effectiveEnv.PAYMENT_WEBHOOK_SECRET ||= `${TEST_ONLY_SECRET_FALLBACK}_pay_webhook`;
  }

  const parsed = envSchema.safeParse(effectiveEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const corsList = parsed.data.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsList.some((origin) => origin === "*")) {
    throw new Error(
      "Invalid environment configuration: CORS_ORIGINS cannot contain wildcard '*' when credentials are enabled",
    );
  }
  if (parsed.data.NODE_ENV === "production" && corsList.length === 0) {
    throw new Error(
      "Invalid environment configuration: CORS_ORIGINS must specify at least one explicit origin in production",
    );
  }

  resolveAndValidateRazorpayConfig(parsed.data);

  return parsed.data;
}

export const env = loadEnv();
