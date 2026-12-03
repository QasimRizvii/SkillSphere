import crypto from "node:crypto";
import type { CourseCurrency } from "@skillsphere/shared-types";
import { env } from "../../config/env.js";

export type SupportedPaymentProviderName = "sandbox" | "razorpay" | "stripe";

export interface GatewayOrderResult {
  providerName: SupportedPaymentProviderName;
  providerOrderId: string;
  sandboxPaymentId?: string;
  sandboxSignature?: string;
}

export interface PaymentGatewayProvider {
  readonly providerName: SupportedPaymentProviderName;
  createOrder(input: {
    orderId: string;
    amount: number;
    currency: CourseCurrency;
    receipt: string;
  }): Promise<GatewayOrderResult>;
  verifyCallbackSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    providerSignature: string;
  }): boolean;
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

  constructor(
    private readonly keySecret: string = env.PAYMENT_KEY_SECRET,
    private readonly webhookSecret: string = env.PAYMENT_WEBHOOK_SECRET,
  ) {}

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
      providerOrderId,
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
  private readonly sandboxDelegate: SandboxPaymentGatewayProvider;
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;

  constructor(options?: {
    providerName?: SupportedPaymentProviderName;
    keyId?: string;
    keySecret?: string;
    webhookSecret?: string;
  }) {
    this.providerName = options?.providerName ?? env.PAYMENT_PROVIDER;
    this.keyId = options?.keyId ?? env.PAYMENT_KEY_ID;
    this.keySecret = options?.keySecret ?? env.PAYMENT_KEY_SECRET;
    this.webhookSecret = options?.webhookSecret ?? env.PAYMENT_WEBHOOK_SECRET;
    this.sandboxDelegate = new SandboxPaymentGatewayProvider(this.keySecret, this.webhookSecret);
  }

  public async createOrder(input: {
    orderId: string;
    amount: number;
    currency: CourseCurrency;
    receipt: string;
  }): Promise<GatewayOrderResult> {
    if (this.providerName === "sandbox") {
      return this.sandboxDelegate.createOrder(input);
    }

    if (this.providerName === "razorpay") {
      const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
      const res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(input.amount * 100),
          currency: input.currency,
          receipt: input.receipt,
        }),
      });
      if (!res.ok) {
        throw new Error(`Razorpay order creation failed (${res.status})`);
      }
      const data = (await res.json()) as { id: string };
      return { providerName: "razorpay", providerOrderId: data.id };
    }

    // Stripe PaymentIntent compatible adapter
    const body = new URLSearchParams({
      amount: String(Math.round(input.amount * 100)),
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
    return { providerName: "stripe", providerOrderId: data.id };
  }

  public verifyCallbackSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    providerSignature: string;
  }): boolean {
    // Razorpay & sandbox both compute HMAC-SHA256(orderId|paymentId, keySecret)
    const expected = crypto
      .createHmac("sha256", this.keySecret)
      .update(`${input.providerOrderId}|${input.providerPaymentId}`)
      .digest("hex");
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
