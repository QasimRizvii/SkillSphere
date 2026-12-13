import crypto from "node:crypto";
import type {
  CourseCurrency,
  PaymentGatewayMode,
  PublicBillingGatewayConfigDto,
} from "@skillsphere/shared-types";
import { env } from "../../config/env.js";
import {
  RAZORPAY_API_BASE_URL,
  RAZORPAY_CHECKOUT_SCRIPT_URL,
  type ResolvedRazorpayConfig,
  buildPublicGatewayConfig,
  resolveAndValidateRazorpayConfig,
} from "./razorpayConfig.js";

export type SupportedPaymentProviderName = "sandbox" | "razorpay" | "stripe";

export interface GatewayOrderResult {
  providerName: SupportedPaymentProviderName;
  mode: PaymentGatewayMode;
  providerOrderId: string;
  amountSubunits: number;
  currency: CourseCurrency;
  keyId?: string;
  sandboxPaymentId?: string;
  sandboxSignature?: string;
}

export interface GatewayPaymentDetails {
  providerPaymentId: string;
  providerOrderId: string;
  status: "created" | "authorized" | "captured" | "failed" | "refunded" | "pending";
  amountSubunits: number;
  currency: string;
  method: string | null;
  captured: boolean;
  errorDescription: string | null;
}

export interface GatewayRefundResult {
  refundId: string;
  amountSubunits: number;
  status: "pending" | "processed" | "failed";
}

export interface PaymentGatewayProvider {
  readonly providerName: SupportedPaymentProviderName;
  readonly mode: PaymentGatewayMode;
  getPublicCheckoutConfig(): PublicBillingGatewayConfigDto;
  createOrder(input: {
    orderId: string;
    amount: number;
    currency: CourseCurrency;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<GatewayOrderResult>;
  verifyCallbackSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    providerSignature: string;
  }): boolean;
  fetchPaymentStatus?(providerPaymentId: string): Promise<GatewayPaymentDetails>;
  createRefund?(input: {
    providerPaymentId: string;
    amountSubunits: number;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<GatewayRefundResult>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean;
  signWebhookPayload(rawBody: string): string;
}

function safeHexCompare(expectedHex: string, actualHex: string): boolean {
  const normalizedActual = actualHex.trim().toLowerCase();
  if (expectedHex.length !== normalizedActual.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(expectedHex), Buffer.from(normalizedActual));
}

export class SandboxPaymentGatewayProvider implements PaymentGatewayProvider {
  public readonly providerName: SupportedPaymentProviderName = "sandbox";
  public readonly mode: PaymentGatewayMode = "sandbox";

  constructor(
    private readonly keySecret: string = env.PAYMENT_KEY_SECRET,
    private readonly webhookSecret: string = env.PAYMENT_WEBHOOK_SECRET,
  ) {}

  public getPublicCheckoutConfig(): PublicBillingGatewayConfigDto {
    return {
      enabled: false,
      provider: this.providerName,
      mode: "sandbox",
      keyId: null,
      checkoutScriptUrl: null,
    };
  }

  private signCallback(providerOrderId: string, providerPaymentId: string): string {
    return crypto
      .createHmac("sha256", this.keySecret)
      .update(`${providerOrderId}|${providerPaymentId}`)
      .digest("hex");
  }

  public async createOrder(input: {
    orderId: string;
    amount: number;
    currency: CourseCurrency;
    receipt: string;
  }): Promise<GatewayOrderResult> {
    const providerOrderId = `order_sbx_${input.orderId.slice(-12)}_${crypto.randomBytes(3).toString("hex")}`;
    const sandboxPaymentId = `pay_sbx_${crypto.randomBytes(6).toString("hex")}`;
    const sandboxSignature = this.signCallback(providerOrderId, sandboxPaymentId);
    return {
      providerName: this.providerName,
      mode: "sandbox",
      providerOrderId,
      amountSubunits: Math.round(input.amount * 100),
      currency: input.currency,
      sandboxPaymentId,
      sandboxSignature,
    };
  }

  public verifyCallbackSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    providerSignature: string;
  }): boolean {
    const expected = this.signCallback(input.providerOrderId, input.providerPaymentId);
    return safeHexCompare(expected, input.providerSignature);
  }

  public signWebhookPayload(rawBody: string): string {
    return crypto.createHmac("sha256", this.webhookSecret).update(rawBody).digest("hex");
  }

  public verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean {
    if (!signatureHeader.trim()) return false;
    const expected = this.signWebhookPayload(rawBody);
    return safeHexCompare(expected, signatureHeader);
  }
}

export class ConfigurablePaymentGatewayProvider implements PaymentGatewayProvider {
  public readonly providerName: SupportedPaymentProviderName;
  public readonly mode: PaymentGatewayMode;
  private readonly resolvedConfig: ResolvedRazorpayConfig;
  private readonly sandboxDelegate: SandboxPaymentGatewayProvider;
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;

  constructor(options?: {
    providerName?: SupportedPaymentProviderName;
    mode?: PaymentGatewayMode;
    razorpayEnabled?: boolean;
    keyId?: string;
    keySecret?: string;
    webhookSecret?: string;
  }) {
    if (options) {
      this.resolvedConfig = resolveAndValidateRazorpayConfig({
        NODE_ENV: env.NODE_ENV,
        WEB_URL: env.WEB_URL,
        API_URL: env.API_URL,
        PAYMENT_PROVIDER: options.providerName ?? env.PAYMENT_PROVIDER,
        RAZORPAY_ENABLED: options.razorpayEnabled ?? options.providerName === "razorpay",
        RAZORPAY_MODE:
          options.mode === "live" || options.mode === "test" ? options.mode : env.RAZORPAY_MODE,
        RAZORPAY_KEY_ID: options.keyId ?? env.RAZORPAY_KEY_ID,
        RAZORPAY_KEY_SECRET: options.keySecret ?? env.RAZORPAY_KEY_SECRET,
        RAZORPAY_WEBHOOK_SECRET: options.webhookSecret ?? env.RAZORPAY_WEBHOOK_SECRET,
        PAYMENT_KEY_ID: options.keyId ?? env.PAYMENT_KEY_ID,
        PAYMENT_KEY_SECRET: options.keySecret ?? env.PAYMENT_KEY_SECRET,
        PAYMENT_WEBHOOK_SECRET: options.webhookSecret ?? env.PAYMENT_WEBHOOK_SECRET,
      });
    } else {
      this.resolvedConfig = resolveAndValidateRazorpayConfig(env);
    }

    this.providerName = this.resolvedConfig.provider;
    this.mode = this.resolvedConfig.mode;
    this.keyId = this.resolvedConfig.keyId;
    this.keySecret = this.resolvedConfig.keySecret;
    this.webhookSecret = this.resolvedConfig.webhookSecret;
    this.sandboxDelegate = new SandboxPaymentGatewayProvider(this.keySecret, this.webhookSecret);
  }

  public getPublicCheckoutConfig(): PublicBillingGatewayConfigDto {
    return buildPublicGatewayConfig({
      ...this.resolvedConfig,
      checkoutScriptUrl: this.providerName === "razorpay" ? RAZORPAY_CHECKOUT_SCRIPT_URL : null,
    });
  }

  private getRazorpayAuthHeader(): string {
    return `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64")}`;
  }

  public async createOrder(input: {
    orderId: string;
    amount: number;
    currency: CourseCurrency;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<GatewayOrderResult> {
    if (this.providerName === "sandbox") {
      return this.sandboxDelegate.createOrder(input);
    }

    const amountSubunits = Math.round(input.amount * 100);

    if (this.providerName === "razorpay") {
      const res = await fetch(`${RAZORPAY_API_BASE_URL}/orders`, {
        method: "POST",
        headers: {
          Authorization: this.getRazorpayAuthHeader(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountSubunits,
          currency: input.currency,
          receipt: input.receipt,
          payment_capture: 1,
          notes: {
            internalOrderId: input.orderId,
            mode: this.mode,
            ...(input.notes ?? {}),
          },
        }),
      });
      if (!res.ok) {
        const errorBody = (await res.json().catch(() => ({}))) as {
          error?: { description?: string };
        };
        const reason = errorBody.error?.description ?? `HTTP ${res.status}`;
        throw new Error(`Razorpay order creation failed: ${reason}`);
      }
      const data = (await res.json()) as {
        id: string;
        amount?: number;
        currency?: CourseCurrency;
      };
      return {
        providerName: "razorpay",
        mode: this.mode,
        keyId: this.keyId,
        providerOrderId: data.id,
        amountSubunits: typeof data.amount === "number" ? data.amount : amountSubunits,
        currency: data.currency ?? input.currency,
      };
    }

    // Stripe PaymentIntent compatible adapter
    const body = new URLSearchParams({
      amount: String(amountSubunits),
      currency: input.currency.toLowerCase(),
      "metadata[orderId]": input.orderId,
      "metadata[receipt]": input.receipt,
    });
    const res = await fetch("https://api.stripe.com/v1/payment_intents", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.keySecret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });
    if (!res.ok) {
      throw new Error(`Stripe PaymentIntent creation failed (${res.status})`);
    }
    const data = (await res.json()) as { id: string };
    return {
      providerName: "stripe",
      mode: "sandbox",
      providerOrderId: data.id,
      amountSubunits,
      currency: input.currency,
    };
  }

  public verifyCallbackSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    providerSignature: string;
  }): boolean {
    if (this.providerName === "sandbox") {
      return this.sandboxDelegate.verifyCallbackSignature(input);
    }
    const expected = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${input.providerOrderId}|${input.providerPaymentId}`)
      .digest("hex");
    return safeHexCompare(expected, input.providerSignature);
  }

  public async fetchPaymentStatus(providerPaymentId: string): Promise<GatewayPaymentDetails> {
    if (this.providerName !== "razorpay") {
      throw new Error("Remote payment lookup is only supported for Razorpay");
    }

    const res = await fetch(
      `${RAZORPAY_API_BASE_URL}/payments/${encodeURIComponent(providerPaymentId)}`,
      {
        method: "GET",
        headers: {
          Authorization: this.getRazorpayAuthHeader(),
        },
      },
    );
    if (!res.ok) {
      throw new Error(`Razorpay payment lookup failed (${res.status})`);
    }
    const data = (await res.json()) as {
      id: string;
      order_id?: string | null;
      status?: string;
      amount?: number;
      currency?: string;
      method?: string | null;
      captured?: boolean;
      error_description?: string | null;
    };

    const rawStatus = String(data.status ?? "pending").toLowerCase();
    const mappedStatus: GatewayPaymentDetails["status"] =
      rawStatus === "captured"
        ? "captured"
        : rawStatus === "authorized"
          ? "authorized"
          : rawStatus === "failed"
            ? "failed"
            : rawStatus === "refunded"
              ? "refunded"
              : rawStatus === "created"
                ? "created"
                : "pending";

    return {
      providerPaymentId: data.id,
      providerOrderId: String(data.order_id ?? ""),
      status: mappedStatus,
      amountSubunits: Number(data.amount ?? 0),
      currency: String(data.currency ?? "INR").toUpperCase(),
      method: data.method ?? null,
      captured: Boolean(data.captured || mappedStatus === "captured"),
      errorDescription: data.error_description ?? null,
    };
  }

  public async createRefund(input: {
    providerPaymentId: string;
    amountSubunits: number;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<GatewayRefundResult> {
    if (this.providerName !== "razorpay") {
      return {
        refundId: `rfnd_sbx_${crypto.randomBytes(6).toString("hex")}`,
        amountSubunits: input.amountSubunits,
        status: "processed",
      };
    }

    const res = await fetch(
      `${RAZORPAY_API_BASE_URL}/payments/${encodeURIComponent(input.providerPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: this.getRazorpayAuthHeader(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: input.amountSubunits,
          speed: "normal",
          receipt: input.receipt,
          notes: input.notes ?? {},
        }),
      },
    );
    if (!res.ok) {
      const errorBody = (await res.json().catch(() => ({}))) as {
        error?: { description?: string };
      };
      const reason = errorBody.error?.description ?? `HTTP ${res.status}`;
      throw new Error(`Razorpay refund request failed: ${reason}`);
    }
    const data = (await res.json()) as {
      id: string;
      amount?: number;
      status?: string;
    };
    const rawStatus = String(data.status ?? "processed").toLowerCase();
    return {
      refundId: data.id,
      amountSubunits: Number(data.amount ?? input.amountSubunits),
      status: rawStatus === "failed" ? "failed" : rawStatus === "pending" ? "pending" : "processed",
    };
  }

  public signWebhookPayload(rawBody: string): string {
    return crypto.createHmac("sha256", this.webhookSecret).update(rawBody).digest("hex");
  }

  public verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean {
    if (!signatureHeader.trim()) return false;
    const expected = this.signWebhookPayload(rawBody);
    return safeHexCompare(expected, signatureHeader);
  }
}
