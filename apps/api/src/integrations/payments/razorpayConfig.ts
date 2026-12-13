import type { PaymentGatewayMode, PublicBillingGatewayConfigDto } from "@skillsphere/shared-types";

export const RAZORPAY_CHECKOUT_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
export const RAZORPAY_API_BASE_URL = "https://api.razorpay.com/v1";

export interface RazorpayEnvInput {
  NODE_ENV?: string;
  WEB_URL?: string;
  API_URL?: string;
  PAYMENT_PROVIDER?: string;
  PAYMENT_KEY_ID?: string;
  PAYMENT_KEY_SECRET?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  RAZORPAY_ENABLED?: boolean | string;
  RAZORPAY_MODE?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
}

export interface ResolvedRazorpayConfig {
  enabled: boolean;
  provider: "sandbox" | "razorpay" | "stripe";
  mode: PaymentGatewayMode;
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  checkoutScriptUrl: string | null;
}

function normalizeBoolean(value: boolean | string | undefined): boolean {
  if (typeof value === "boolean") return value;
  return (
    String(value ?? "")
      .trim()
      .toLowerCase() === "true"
  );
}

function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized.startsWith("replace_with_") ||
    normalized.startsWith("your_") ||
    normalized === "<key>" ||
    normalized === "changeme"
  );
}

/**
 * Validates and resolves centralized Razorpay configuration from environment variables.
 * Never logs or echoes secret values in error messages, and never silently falls back between test and live modes.
 */
export function resolveAndValidateRazorpayConfig(input: RazorpayEnvInput): ResolvedRazorpayConfig {
  const razorpayFlag = normalizeBoolean(input.RAZORPAY_ENABLED);
  const explicitProvider = String(input.PAYMENT_PROVIDER ?? "sandbox")
    .trim()
    .toLowerCase();
  const isRazorpayActive = razorpayFlag || explicitProvider === "razorpay";

  if (!isRazorpayActive) {
    if (explicitProvider === "stripe") {
      return {
        enabled: false,
        provider: "stripe",
        mode: "sandbox",
        keyId: String(input.PAYMENT_KEY_ID ?? "sandbox_key_id").trim(),
        keySecret: String(input.PAYMENT_KEY_SECRET ?? "").trim(),
        webhookSecret: String(input.PAYMENT_WEBHOOK_SECRET ?? "").trim(),
        checkoutScriptUrl: null,
      };
    }

    return {
      enabled: false,
      provider: "sandbox",
      mode: "sandbox",
      keyId: String(input.PAYMENT_KEY_ID ?? "sandbox_key_id").trim(),
      keySecret: String(input.PAYMENT_KEY_SECRET ?? "").trim(),
      webhookSecret: String(input.PAYMENT_WEBHOOK_SECRET ?? "").trim(),
      checkoutScriptUrl: null,
    };
  }

  const rawMode = String(input.RAZORPAY_MODE ?? "test")
    .trim()
    .toLowerCase();
  if (rawMode !== "test" && rawMode !== "live") {
    throw new Error(
      "Invalid Razorpay configuration: RAZORPAY_MODE must be either 'test' or 'live'",
    );
  }
  const mode: "test" | "live" = rawMode;

  const keyId = String(input.RAZORPAY_KEY_ID || input.PAYMENT_KEY_ID || "").trim();
  const keySecret = String(input.RAZORPAY_KEY_SECRET || input.PAYMENT_KEY_SECRET || "").trim();
  const webhookSecret = String(
    input.RAZORPAY_WEBHOOK_SECRET || input.PAYMENT_WEBHOOK_SECRET || "",
  ).trim();

  if (!keyId || isPlaceholder(keyId)) {
    throw new Error(
      "Invalid Razorpay configuration: RAZORPAY_KEY_ID is required when Razorpay is enabled",
    );
  }
  if (!keySecret || isPlaceholder(keySecret) || keySecret.startsWith("dev_only_")) {
    throw new Error(
      "Invalid Razorpay configuration: RAZORPAY_KEY_SECRET is required when Razorpay is enabled",
    );
  }
  if (!webhookSecret || isPlaceholder(webhookSecret) || webhookSecret.startsWith("dev_only_")) {
    throw new Error(
      "Invalid Razorpay configuration: RAZORPAY_WEBHOOK_SECRET is required when Razorpay is enabled",
    );
  }

  if (mode === "test") {
    if (keyId.startsWith("rzp_live_")) {
      throw new Error(
        "Invalid Razorpay configuration: RAZORPAY_MODE=test cannot use a live key (rzp_live_*); refusing silent fallback",
      );
    }
    if (!keyId.startsWith("rzp_test_")) {
      throw new Error(
        "Invalid Razorpay configuration: RAZORPAY_MODE=test requires a RAZORPAY_KEY_ID starting with 'rzp_test_'",
      );
    }
  } else {
    if (keyId.startsWith("rzp_test_")) {
      throw new Error(
        "Invalid Razorpay configuration: RAZORPAY_MODE=live cannot use a test key (rzp_test_*); refusing silent fallback",
      );
    }
    if (!keyId.startsWith("rzp_live_")) {
      throw new Error(
        "Invalid Razorpay configuration: RAZORPAY_MODE=live requires a RAZORPAY_KEY_ID starting with 'rzp_live_'",
      );
    }
    const apiUrl = String(input.API_URL ?? "")
      .trim()
      .toLowerCase();
    if (
      input.NODE_ENV === "production" &&
      (apiUrl.includes("localhost") || apiUrl.includes("127.0.0.1"))
    ) {
      throw new Error(
        "Invalid Razorpay configuration: API_URL cannot point to localhost when RAZORPAY_MODE=live in production",
      );
    }
  }

  return {
    enabled: true,
    provider: "razorpay",
    mode,
    keyId,
    keySecret,
    webhookSecret,
    checkoutScriptUrl: RAZORPAY_CHECKOUT_SCRIPT_URL,
  };
}

export function buildPublicGatewayConfig(
  config: ResolvedRazorpayConfig,
): PublicBillingGatewayConfigDto {
  return {
    enabled: config.enabled,
    provider: config.provider,
    mode: config.mode,
    keyId: config.enabled ? config.keyId : null,
    checkoutScriptUrl: config.checkoutScriptUrl,
  };
}
