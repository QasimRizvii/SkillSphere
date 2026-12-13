import type { RazorpayCheckoutSessionDto } from "@skillsphere/shared-types";
import { webEnv } from "@/constants/env";

const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailureEvent {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

interface RazorpayInstance {
  open(): void;
  on(event: "payment.failed", callback: (response: RazorpayFailureEvent) => void): void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let scriptLoadPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout requires a browser environment"));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          scriptLoadPromise = null;
          reject(new Error("Unable to load Razorpay Standard Checkout script"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error("Unable to load Razorpay Standard Checkout script"));
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

export type RazorpayModalOutcome =
  | {
      status: "completed";
      payload: RazorpaySuccessPayload;
    }
  | {
      status: "failed";
      reason: string;
      paymentId?: string;
      orderId?: string;
    }
  | {
      status: "dismissed";
    };

export async function openRazorpayStandardCheckout(
  session: RazorpayCheckoutSessionDto,
): Promise<RazorpayModalOutcome> {
  await loadRazorpayCheckoutScript();
  const RazorpayCtor = window.Razorpay;
  if (!RazorpayCtor) {
    throw new Error("Razorpay Standard Checkout is unavailable in this browser");
  }

  const resolvedKey = session.keyId || webEnv.VITE_RAZORPAY_KEY_ID;
  if (!resolvedKey) {
    throw new Error("Razorpay public key ID is missing");
  }

  return new Promise<RazorpayModalOutcome>((resolve) => {
    let settled = false;
    const settle = (outcome: RazorpayModalOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    const instance = new RazorpayCtor({
      key: resolvedKey,
      amount: session.amountSubunits,
      currency: session.currency,
      name: session.name,
      description: session.description,
      ...(session.image ? { image: session.image } : {}),
      order_id: session.orderId,
      prefill: session.prefill,
      notes: session.notes,
      theme: {
        color: "#5422A8",
      },
      handler: (response: RazorpaySuccessPayload) => {
        settle({
          status: "completed",
          payload: response,
        });
      },
      modal: {
        ondismiss: () => {
          settle({ status: "dismissed" });
        },
      },
    });

    instance.on("payment.failed", (failureResponse) => {
      const description =
        failureResponse.error?.description ||
        failureResponse.error?.reason ||
        "Payment declined by Razorpay";
      settle({
        status: "failed",
        reason: description,
        paymentId: failureResponse.error?.metadata?.payment_id,
        orderId: failureResponse.error?.metadata?.order_id,
      });
    });

    instance.open();
  });
}
