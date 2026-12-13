import { isPaymentSettledStatus, isPrivilegedAdminRole } from "@skillsphere/shared-types";
import {
  cancelPaymentSchema,
  cancelSubscriptionSchema,
  createCheckoutOrderSchema,
  createTeacherPayoutSchema,
  institutionalInquirySchema,
  refundPaymentSchema,
  updateBillingSettingsSchema,
  verifyPaymentCallbackSchema,
} from "@skillsphere/validation";
import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse.js";
import { AppError } from "../../utils/appError.js";
import type { BillingService } from "./billing.service.js";

export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  public getGatewayConfig = async (_req: Request, res: Response): Promise<void> => {
    const gateway = this.billingService.getGatewayConfig();
    sendSuccess(res, {
      statusCode: 200,
      message: "Payment gateway configuration retrieved",
      data: { gateway },
    });
  };

  public getPlans = async (_req: Request, res: Response): Promise<void> => {
    const config = await this.billingService.getBillingPlans();
    sendSuccess(res, {
      statusCode: 200,
      message: "Billing plans retrieved",
      data: { config },
    });
  };

  public submitInstitutionalInquiry = async (req: Request, res: Response): Promise<void> => {
    const input = institutionalInquirySchema.parse(req.body);
    const inquiry = await this.billingService.submitInstitutionalInquiry(input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Institutional inquiry submitted",
      data: { inquiry },
    });
  };

  public createCheckoutOrder = async (req: Request, res: Response): Promise<void> => {
    const input = createCheckoutOrderSchema.parse(req.body);
    const order = await this.billingService.createCheckoutOrder(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Checkout order created",
      data: order,
    });
  };

  public verifyPaymentCallback = async (req: Request, res: Response): Promise<void> => {
    const input = verifyPaymentCallbackSchema.parse(req.body);
    const result = await this.billingService.verifyPaymentCallback(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: isPaymentSettledStatus(result.payment.status)
        ? "Payment verified and access granted"
        : "Payment verification recorded",
      data: result,
    });
  };

  public cancelPayment = async (req: Request, res: Response): Promise<void> => {
    const paymentId = String(req.params.paymentId ?? "").trim();
    if (!paymentId) throw new AppError("Payment ID is required", 400, "VALIDATION_ERROR");
    const input = cancelPaymentSchema.parse(req.body ?? {});
    const payment = await this.billingService.cancelPayment(
      req.auth!.userId,
      paymentId,
      input.reason,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Checkout order cancelled",
      data: { payment },
    });
  };

  public retryPayment = async (req: Request, res: Response): Promise<void> => {
    const paymentId = String(req.params.paymentId ?? "").trim();
    if (!paymentId) throw new AppError("Payment ID is required", 400, "VALIDATION_ERROR");
    const order = await this.billingService.retryPayment(req.auth!.userId, paymentId);
    sendSuccess(res, {
      statusCode: 201,
      message: "Retry checkout order created",
      data: order,
    });
  };

  public handlePaymentWebhook = async (req: Request, res: Response): Promise<void> => {
    const signatureHeader = String(
      req.header("x-razorpay-signature") ?? req.header("x-payment-signature") ?? "",
    );
    const eventIdHeader = String(req.header("x-razorpay-event-id") ?? "").trim();
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});
    const result = await this.billingService.handlePaymentWebhook(
      rawBody,
      signatureHeader,
      (req.body ?? {}) as Record<string, unknown>,
      eventIdHeader,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: result.deduplicated ? "Webhook already processed" : "Webhook processed",
      data: result,
    });
  };

  public listMyPayments = async (req: Request, res: Response): Promise<void> => {
    const payments = await this.billingService.getMyPayments(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Payment history retrieved",
      data: { payments },
    });
  };

  public getPaymentInvoice = async (req: Request, res: Response): Promise<void> => {
    const paymentId = String(req.params.paymentId ?? "").trim();
    if (!paymentId) throw new AppError("Payment ID is required", 400, "VALIDATION_ERROR");
    const isAdmin = isPrivilegedAdminRole(req.auth!.adminRole);
    const invoice = await this.billingService.getPaymentInvoice(
      req.auth!.userId,
      isAdmin,
      paymentId,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Invoice retrieved",
      data: { invoice },
    });
  };

  public getMySubscription = async (req: Request, res: Response): Promise<void> => {
    const payload = await this.billingService.getMySubscription(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Subscription status retrieved",
      data: payload,
    });
  };

  public cancelMySubscription = async (req: Request, res: Response): Promise<void> => {
    const input = cancelSubscriptionSchema.parse(req.body);
    const subscription = await this.billingService.cancelMySubscription(
      req.auth!.userId,
      input.cancelAtPeriodEnd,
    );
    sendSuccess(res, {
      statusCode: 200,
      message: "Subscription preference updated",
      data: { subscription },
    });
  };

  public getTeacherEarnings = async (req: Request, res: Response): Promise<void> => {
    const earnings = await this.billingService.getTeacherEarnings(req.auth!.userId);
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher earnings retrieved",
      data: { earnings },
    });
  };

  public adminUpdateSettings = async (req: Request, res: Response): Promise<void> => {
    const input = updateBillingSettingsSchema.parse(req.body);
    const config = await this.billingService.adminUpdateSettings(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 200,
      message: "Billing settings updated",
      data: { config },
    });
  };

  public adminListPayments = async (_req: Request, res: Response): Promise<void> => {
    const payments = await this.billingService.adminListPayments();
    sendSuccess(res, {
      statusCode: 200,
      message: "All payments retrieved",
      data: { payments },
    });
  };

  public adminRefundPayment = async (req: Request, res: Response): Promise<void> => {
    const paymentId = String(req.params.paymentId ?? "").trim();
    if (!paymentId) throw new AppError("Payment ID is required", 400, "VALIDATION_ERROR");
    const input = refundPaymentSchema.parse(req.body);
    const payment = await this.billingService.adminRefundPayment(
      req.auth!.userId,
      paymentId,
      input,
    );
    sendSuccess(res, {
      statusCode: 200,
      message:
        payment.status === "partially_refunded"
          ? "Partial refund processed"
          : "Payment refunded and entitlements reversed",
      data: { payment },
    });
  };

  public adminListPayouts = async (_req: Request, res: Response): Promise<void> => {
    const payouts = await this.billingService.adminListPayouts();
    sendSuccess(res, {
      statusCode: 200,
      message: "Teacher payouts retrieved",
      data: { payouts },
    });
  };

  public adminCreatePayout = async (req: Request, res: Response): Promise<void> => {
    const input = createTeacherPayoutSchema.parse(req.body);
    const payout = await this.billingService.adminCreatePayout(req.auth!.userId, input);
    sendSuccess(res, {
      statusCode: 201,
      message: "Teacher payout recorded",
      data: { payout },
    });
  };
}
