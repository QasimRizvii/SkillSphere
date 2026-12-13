import crypto from "node:crypto";
import {
  isPaymentRefundableStatus,
  isPaymentSettledStatus,
  type BillingPlanConfigDto,
  type CheckoutOrderPayloadDto,
  type CouponDto,
  type CourseCurrency,
  type InstitutionalInquiryDto,
  type InvoiceDto,
  type PaymentRecordDto,
  type PublicBillingGatewayConfigDto,
  type RazorpayCheckoutSessionDto,
  type SubscriptionDto,
  type TeacherEarningEntryDto,
  type TeacherEarningsSummaryDto,
  type TeacherPayoutDto,
} from "@skillsphere/shared-types";
import type {
  CreateCheckoutOrderInput,
  CreateTeacherPayoutInput,
  InstitutionalInquiryInput,
  RefundPaymentInput,
  UpdateBillingSettingsInput,
  VerifyPaymentCallbackInput,
} from "@skillsphere/validation";
import type { PaymentGatewayProvider } from "../../integrations/payments/paymentGatewayProvider.js";
import { AppError } from "../../utils/appError.js";
import type { NotificationDispatcher } from "../../utils/notificationDispatcher.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ICourseRepository } from "../courses/course.repository.js";
import type { ILearningRepository } from "../learning/learning.repository.js";
import type {
  IBillingRepository,
  StoredBillingSettingsRecord,
  StoredPaymentRecord,
} from "./billing.repository.js";

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function generateInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `INV-${year}-${suffix}`;
}

export class BillingService {
  private notifications?: NotificationDispatcher;
  private couponProvider?: {
    findActiveCouponByCode: (code: string) => Promise<CouponDto | null>;
    incrementCouponUsage: (code: string) => Promise<void>;
  };
  private teacherCommissionProvider?: (teacherUserId: string) => Promise<number | null>;

  constructor(
    private readonly billingRepository: IBillingRepository,
    private readonly authRepository: IAuthRepository,
    private readonly courseRepository: ICourseRepository,
    private readonly learningRepository: ILearningRepository,
    private readonly paymentGateway: PaymentGatewayProvider,
  ) {}

  public setNotifications(notifications: NotificationDispatcher): void {
    this.notifications = notifications;
  }

  public setCouponProvider(provider: {
    findActiveCouponByCode: (code: string) => Promise<CouponDto | null>;
    incrementCouponUsage: (code: string) => Promise<void>;
  }): void {
    this.couponProvider = provider;
  }

  public setTeacherCommissionProvider(
    provider: (teacherUserId: string) => Promise<number | null>,
  ): void {
    this.teacherCommissionProvider = provider;
  }

  private buildPlansDto(settings: StoredBillingSettingsRecord): BillingPlanConfigDto {
    const effectiveAnnualMonthlyInr = Math.round(settings.proAnnualInr / 12);
    return {
      proMonthlyInr: settings.proMonthlyInr,
      proAnnualInr: settings.proAnnualInr,
      proMonthlyUsd: settings.proMonthlyUsd,
      proAnnualUsd: settings.proAnnualUsd,
      platformCommissionPercent: settings.platformCommissionPercent,
      updatedAt: settings.updatedAt.toISOString(),
      plans: [
        {
          code: "free",
          name: "Free Community",
          audience: "Learners starting out",
          priceInr: 0,
          effectiveMonthlyInr: 0,
          priceUsd: 0,
          billingInterval: "none",
          features: [
            "Unlimited free community courses",
            "10 daily AI tutor & explainer requests",
            "Course discussions & completion certificates",
          ],
        },
        {
          code: "pro_monthly",
          name: "Learner Pro Monthly",
          audience: "Active daily learners",
          priceInr: settings.proMonthlyInr,
          effectiveMonthlyInr: settings.proMonthlyInr,
          priceUsd: settings.proMonthlyUsd,
          billingInterval: "month",
          features: [
            "60 daily AI tutor, roadmap & quiz hint requests",
            "Priority adaptive study schedules & skill-gap insights",
            "Cancel anytime from Billing & Subscriptions",
          ],
        },
        {
          code: "pro_annual",
          name: "Learner Pro Annual",
          audience: "Best value · Save 34%",
          priceInr: settings.proAnnualInr,
          effectiveMonthlyInr: effectiveAnnualMonthlyInr,
          priceUsd: settings.proAnnualUsd,
          billingInterval: "year",
          features: [
            `₹${effectiveAnnualMonthlyInr}/month effective annual target`,
            "Full Pro AI quotas (1,200 requests/month)",
            "All SkillSphere Live open cohorts included",
          ],
        },
        {
          code: "institutional",
          name: "Institutional",
          audience: "Universities & training teams",
          priceInr: null,
          effectiveMonthlyInr: null,
          priceUsd: null,
          billingInterval: "custom",
          features: [
            "Bulk learner seats & curated curriculum tracks",
            "Dedicated cohort dashboards & verifiable certificates",
            "Custom SLA and centralized invoicing",
          ],
        },
      ],
    };
  }

  public getGatewayConfig(): PublicBillingGatewayConfigDto {
    return this.paymentGateway.getPublicCheckoutConfig();
  }

  public async getBillingPlans(): Promise<BillingPlanConfigDto> {
    const settings = await this.billingRepository.getBillingSettings();
    return this.buildPlansDto(settings);
  }

  public async submitInstitutionalInquiry(
    input: InstitutionalInquiryInput,
  ): Promise<InstitutionalInquiryDto> {
    const created = await this.billingRepository.createInstitutionalInquiry({
      organizationName: input.organizationName,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      seatCount: input.seatCount,
      notes: input.notes,
    });
    await this.notifications?.notifyAdminsAndOwners({
      type: "billing",
      title: `Institutional inquiry: ${created.organizationName}`,
      body: `${created.contactName} (${created.seatCount} seats) requested enterprise onboarding.`,
      link: "/admin",
    });
    return created;
  }

  public async createCheckoutOrder(
    userId: string,
    input: CreateCheckoutOrderInput,
  ): Promise<CheckoutOrderPayloadDto> {
    const settings = await this.billingRepository.getBillingSettings();
    const paymentId = this.billingRepository.allocatePaymentId();
    const invoiceNumber = generateInvoiceNumber();

    let itemType: "course_purchase" | "subscription";
    let courseId: string | null = null;
    let planCode: "pro_monthly" | "pro_annual" | null = null;
    let teacherId: string | null = null;
    let originalAmount = 0;
    let baseAmount = 0;
    let discountAmount = 0;
    let appliedCouponCode: string | null = null;
    let grossAmount = 0;
    let platformFeeAmount = 0;
    let teacherNetAmount = 0;
    let currency: CourseCurrency = input.currency;
    let commissionPercent = settings.platformCommissionPercent;
    let itemTitle = "SkillSphere Pro Subscription";

    const buyer = await this.authRepository.findUserById(userId);
    if (!buyer || buyer.status !== "active") {
      throw new AppError("Authenticated buyer account is required", 403, "ACCOUNT_INACTIVE");
    }

    if (input.itemType === "course") {
      const course = await this.courseRepository.findCourseBySlugOrId(input.courseId!);
      if (!course || course.status !== "published") {
        throw new AppError("Published course not found", 404, "COURSE_NOT_FOUND");
      }
      if (course.pricing.isFree || course.pricing.amount <= 0) {
        throw new AppError(
          "This course is free and can be enrolled directly",
          400,
          "COURSE_IS_FREE",
        );
      }

      const existingEnrollment = await this.learningRepository.findEnrollment(userId, course.id);
      if (existingEnrollment && existingEnrollment.status !== "revoked") {
        throw new AppError("You are already enrolled in this course", 409, "ALREADY_ENROLLED");
      }

      itemType = "course_purchase";
      courseId = course.id;
      teacherId = course.teacherId;
      currency = course.pricing.currency;
      originalAmount = roundCurrency(course.pricing.amount);
      itemTitle = course.title;
      const discountPercent = course.pricing.discountPercent ?? 0;
      baseAmount = roundCurrency(course.pricing.amount * (1 - discountPercent / 100));
      if (this.teacherCommissionProvider) {
        const customPercent = await this.teacherCommissionProvider(course.teacherId);
        if (customPercent !== null) {
          commissionPercent = customPercent;
        }
      }
    } else {
      itemType = "subscription";
      planCode = input.planCode!;
      itemTitle =
        planCode === "pro_annual"
          ? "SkillSphere Learner Pro Annual"
          : "SkillSphere Learner Pro Monthly";
      if (currency === "INR") {
        baseAmount = planCode === "pro_annual" ? settings.proAnnualInr : settings.proMonthlyInr;
      } else {
        baseAmount = planCode === "pro_annual" ? settings.proAnnualUsd : settings.proMonthlyUsd;
      }
      originalAmount = roundCurrency(baseAmount);
    }

    if (input.couponCode && this.couponProvider) {
      const coupon = await this.couponProvider.findActiveCouponByCode(input.couponCode);
      if (!coupon) {
        throw new AppError("Coupon code is invalid or expired", 400, "INVALID_COUPON");
      }
      if (coupon.applicableTo !== "all") {
        const expectedScope = itemType === "course_purchase" ? "course" : "subscription";
        if (coupon.applicableTo !== expectedScope) {
          throw new AppError(
            `Coupon ${coupon.code} does not apply to ${expectedScope} purchases`,
            400,
            "COUPON_SCOPE_MISMATCH",
          );
        }
      }
      if (coupon.currency !== "ALL" && coupon.currency !== currency) {
        throw new AppError(
          `Coupon ${coupon.code} is only valid for ${coupon.currency} orders`,
          400,
          "COUPON_CURRENCY_MISMATCH",
        );
      }
      if (baseAmount < coupon.minOrderAmount) {
        throw new AppError(
          `Order must be at least ${coupon.minOrderAmount} ${currency} to apply ${coupon.code}`,
          400,
          "COUPON_MIN_AMOUNT",
        );
      }
      const computedDiscount =
        coupon.discountType === "percent"
          ? roundCurrency((baseAmount * coupon.discountValue) / 100)
          : roundCurrency(coupon.discountValue);
      const couponDiscount = Math.min(roundCurrency(Math.max(0, baseAmount - 1)), computedDiscount);
      discountAmount = couponDiscount;
      appliedCouponCode = coupon.code;
    }

    originalAmount = roundCurrency(baseAmount);
    grossAmount = Math.max(1, roundCurrency(baseAmount - discountAmount));
    const amountSubunits = Math.round(grossAmount * 100);

    if (itemType === "course_purchase") {
      platformFeeAmount = roundCurrency((grossAmount * commissionPercent) / 100);
      teacherNetAmount = roundCurrency(grossAmount - platformFeeAmount);
    } else {
      platformFeeAmount = grossAmount;
      teacherNetAmount = 0;
    }

    const gatewayConfig = this.paymentGateway.getPublicCheckoutConfig();
    const reusable = await this.billingRepository.findReusableOpenOrder({
      userId,
      itemType,
      courseId,
      planCode,
      currency,
      couponCode: appliedCouponCode,
      grossAmount,
      provider: gatewayConfig.provider,
      mode: gatewayConfig.mode,
    });

    if (reusable) {
      const enriched = await this.billingRepository.enrichPayment(reusable);
      const razorpaySession = this.buildRazorpayCheckoutSession(
        reusable,
        itemTitle,
        buyer.fullName,
        buyer.email,
        gatewayConfig.keyId,
      );
      const sandboxFields =
        gatewayConfig.provider === "sandbox"
          ? await this.buildSandboxFallback(reusable.providerOrderId)
          : {};
      return {
        payment: enriched,
        provider: reusable.provider,
        mode: reusable.mode,
        ...(razorpaySession ? { razorpay: razorpaySession } : {}),
        ...sandboxFields,
      };
    }

    await this.billingRepository.cancelStaleOpenOrders({
      userId,
      itemType,
      courseId,
      planCode,
    });

    const gatewayOrder = await this.paymentGateway.createOrder({
      orderId: paymentId,
      amount: grossAmount,
      currency,
      receipt: invoiceNumber,
      notes: {
        userId,
        itemType,
        ...(courseId ? { courseId } : {}),
        ...(planCode ? { planCode } : {}),
      },
    });

    const created = await this.billingRepository.createPayment({
      id: paymentId,
      invoiceNumber,
      userId,
      itemType,
      courseId,
      planCode,
      teacherId,
      originalAmount,
      grossAmount,
      amountSubunits: gatewayOrder.amountSubunits ?? amountSubunits,
      discountAmount,
      couponCode: appliedCouponCode,
      platformFeeAmount,
      teacherNetAmount,
      currency,
      provider: gatewayOrder.providerName,
      mode: gatewayOrder.mode,
      providerOrderId: gatewayOrder.providerOrderId,
    });

    const enrichedCreated = await this.billingRepository.enrichPayment(created);
    const razorpaySession = this.buildRazorpayCheckoutSession(
      created,
      itemTitle,
      buyer.fullName,
      buyer.email,
      gatewayOrder.keyId ?? gatewayConfig.keyId,
    );

    return {
      payment: enrichedCreated,
      provider: gatewayOrder.providerName,
      mode: gatewayOrder.mode,
      ...(razorpaySession ? { razorpay: razorpaySession } : {}),
      ...(gatewayOrder.sandboxPaymentId ? { sandboxPaymentId: gatewayOrder.sandboxPaymentId } : {}),
      ...(gatewayOrder.sandboxSignature ? { sandboxSignature: gatewayOrder.sandboxSignature } : {}),
    };
  }

  private buildRazorpayCheckoutSession(
    payment: StoredPaymentRecord,
    description: string,
    buyerName: string,
    buyerEmail: string,
    keyId: string | null,
  ): RazorpayCheckoutSessionDto | undefined {
    if (payment.provider !== "razorpay" || !keyId) return undefined;
    return {
      keyId,
      orderId: payment.providerOrderId,
      amountSubunits: payment.amountSubunits || Math.round(payment.grossAmount * 100),
      currency: payment.currency,
      name: "SkillSphere AI",
      description,
      prefill: {
        name: buyerName,
        email: buyerEmail,
      },
      notes: {
        internalPaymentId: payment.id,
        invoiceNumber: payment.invoiceNumber,
        itemType: payment.itemType,
      },
      mode: payment.mode === "live" ? "live" : "test",
    };
  }

  private async buildSandboxFallback(_providerOrderId: string): Promise<{
    sandboxPaymentId?: string;
    sandboxSignature?: string;
  }> {
    // Reusing an open sandbox order creates a fresh gateway order on retry when needed;
    // keep return type symmetrical with CheckoutOrderPayloadDto.
    return {};
  }

  private async finalizeCapturedPayment(
    payment: StoredPaymentRecord,
    providerPaymentId: string,
    options?: {
      eventId?: string;
      paymentMethod?: string | null;
    },
  ): Promise<{
    payment: PaymentRecordDto;
    subscription: SubscriptionDto | null;
    enrolledCourseSlug: string | null;
  }> {
    const wasAlreadyPaid = isPaymentSettledStatus(payment.status);
    const updated =
      (await this.billingRepository.markPaymentCaptured({
        paymentId: payment.id,
        providerPaymentId,
        paymentMethod: options?.paymentMethod ?? null,
        eventId: options?.eventId,
      })) ?? payment;

    let subscription: SubscriptionDto | null = null;
    let enrolledCourseSlug: string | null = null;
    let enrolledCourseTitle: string | null = null;

    if (updated.itemType === "course_purchase" && updated.courseId) {
      const course = await this.courseRepository.findCourseById(updated.courseId);
      if (course) {
        enrolledCourseSlug = course.slug;
        enrolledCourseTitle = course.title;
        const existingEnrollment = await this.learningRepository.findEnrollment(
          updated.userId,
          course.id,
        );
        if (!existingEnrollment || existingEnrollment.status === "revoked") {
          await this.learningRepository.createEnrollment({
            userId: updated.userId,
            courseId: course.id,
            totalLessonsSnapshot: course.totalLessons,
          });
        }
      }
    } else if (updated.itemType === "subscription" && updated.planCode) {
      const now = new Date();
      const durationDays = updated.planCode === "pro_annual" ? 365 : 30;
      const periodEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      subscription = await this.billingRepository.upsertSubscription({
        userId: updated.userId,
        planCode: updated.planCode,
        status: "active",
        currency: updated.currency,
        amountPaid: updated.grossAmount,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        latestPaymentId: updated.id,
      });
      await this.authRepository.updateUserSubscriptionTier(updated.userId, "pro");
    }

    if (!wasAlreadyPaid) {
      if (updated.couponCode && this.couponProvider) {
        await this.couponProvider.incrementCouponUsage(updated.couponCode);
      }
      await this.courseRepository.createAuditLog({
        actorId: updated.userId,
        action: `payment.captured.${updated.itemType}`,
        targetType: "payment",
        targetId: updated.id,
        metadata: {
          invoiceNumber: updated.invoiceNumber,
          grossAmount: updated.grossAmount,
          currency: updated.currency,
          provider: updated.provider,
          mode: updated.mode,
          providerOrderId: updated.providerOrderId,
          providerPaymentId,
        },
      });

      const notificationItems: Array<{
        userId: string;
        type: "billing";
        title: string;
        body: string;
        link: string;
      }> = [
        {
          userId: updated.userId,
          type: "billing",
          title:
            updated.itemType === "course_purchase"
              ? `Payment confirmed · ${enrolledCourseTitle ?? "Course unlocked"}`
              : "SkillSphere Pro activated",
          body: `Receipt ${updated.invoiceNumber} (${updated.currency} ${updated.grossAmount}) captured via ${updated.provider}.`,
          link:
            updated.itemType === "course_purchase" && enrolledCourseSlug
              ? `/learn/${enrolledCourseSlug}`
              : "/billing",
        },
      ];

      if (updated.itemType === "course_purchase" && updated.teacherId) {
        notificationItems.push({
          userId: updated.teacherId,
          type: "billing",
          title: `New course enrollment · ${enrolledCourseTitle ?? "Course"}`,
          body: `Net earnings ${updated.currency} ${updated.teacherNetAmount} credited (${updated.invoiceNumber}).`,
          link: "/teacher/dashboard",
        });
      }

      await this.notifications?.notifyUsers(notificationItems);
    }

    return {
      payment: await this.billingRepository.enrichPayment(updated),
      subscription,
      enrolledCourseSlug,
    };
  }

  public async verifyPaymentCallback(
    userId: string,
    input: VerifyPaymentCallbackInput,
  ): Promise<{
    payment: PaymentRecordDto;
    subscription?: SubscriptionDto | null;
    enrolledCourseSlug?: string | null;
  }> {
    const payment = await this.billingRepository.findPaymentById(input.orderId);
    if (!payment) {
      throw new AppError("Payment order not found", 404, "PAYMENT_NOT_FOUND");
    }
    if (payment.userId !== userId) {
      throw new AppError("You are not authorized to verify this payment", 403, "FORBIDDEN");
    }
    if (payment.providerOrderId !== input.providerOrderId) {
      throw new AppError("Provider order mismatch", 400, "INVALID_PAYMENT_ORDER");
    }

    if (isPaymentSettledStatus(payment.status)) {
      const sub =
        payment.itemType === "subscription"
          ? await this.billingRepository.findSubscriptionByUserId(userId)
          : null;
      const course = payment.courseId
        ? await this.courseRepository.findCourseById(payment.courseId)
        : null;
      return {
        payment: await this.billingRepository.enrichPayment(payment),
        subscription: sub,
        enrolledCourseSlug: course?.slug ?? null,
      };
    }

    if (input.simulateFailure) {
      const failed = await this.billingRepository.markPaymentFailed({
        paymentId: payment.id,
        failureReason: input.failureReason || "Payment declined in sandbox checkout",
      });
      return {
        payment: await this.billingRepository.enrichPayment(failed!),
        subscription: null,
        enrolledCourseSlug: null,
      };
    }

    const signatureValid = this.paymentGateway.verifyCallbackSignature({
      providerOrderId: input.providerOrderId,
      providerPaymentId: input.providerPaymentId,
      providerSignature: input.providerSignature,
    });
    if (!signatureValid) {
      await this.courseRepository.createAuditLog({
        actorId: userId,
        action: "security.payment_signature_invalid",
        targetType: "payment",
        targetId: payment.id,
        metadata: {
          provider: payment.provider,
          providerOrderId: payment.providerOrderId,
        },
      });
      throw new AppError(
        "Invalid payment verification signature",
        400,
        "INVALID_PAYMENT_SIGNATURE",
      );
    }

    let paymentMethod: string | null = null;
    if (this.paymentGateway.providerName === "razorpay" && this.paymentGateway.fetchPaymentStatus) {
      const remote = await this.paymentGateway.fetchPaymentStatus(input.providerPaymentId);
      if (remote.providerOrderId && remote.providerOrderId !== payment.providerOrderId) {
        throw new AppError(
          "Payment does not belong to the expected Razorpay order",
          400,
          "INVALID_PAYMENT_ORDER",
        );
      }
      if (remote.currency.toUpperCase() !== payment.currency.toUpperCase()) {
        throw new AppError("Payment currency mismatch", 400, "PAYMENT_CURRENCY_MISMATCH");
      }
      const expectedSubunits = payment.amountSubunits || Math.round(payment.grossAmount * 100);
      if (remote.amountSubunits !== expectedSubunits) {
        throw new AppError("Payment amount mismatch", 400, "PAYMENT_AMOUNT_MISMATCH");
      }
      paymentMethod = remote.method;

      if (remote.status === "failed") {
        const failed = await this.billingRepository.markPaymentFailed({
          paymentId: payment.id,
          providerPaymentId: remote.providerPaymentId,
          failureReason: remote.errorDescription ?? "Payment declined by Razorpay",
        });
        return {
          payment: await this.billingRepository.enrichPayment(failed!),
          subscription: null,
          enrolledCourseSlug: null,
        };
      }

      if (remote.status === "authorized") {
        const authorized = await this.billingRepository.markPaymentState({
          paymentId: payment.id,
          status: "authorized",
          providerPaymentId: remote.providerPaymentId,
          paymentMethod,
        });
        return {
          payment: await this.billingRepository.enrichPayment(authorized!),
          subscription: null,
          enrolledCourseSlug: null,
        };
      }

      if (remote.status === "pending" || remote.status === "created") {
        const pending = await this.billingRepository.markPaymentState({
          paymentId: payment.id,
          status: "pending",
          providerPaymentId: remote.providerPaymentId,
          paymentMethod,
        });
        return {
          payment: await this.billingRepository.enrichPayment(pending!),
          subscription: null,
          enrolledCourseSlug: null,
        };
      }

      if (remote.status !== "captured") {
        throw new AppError(
          `Payment is in state '${remote.status}' and has not been captured`,
          400,
          "PAYMENT_NOT_CAPTURED",
        );
      }
    }

    return this.finalizeCapturedPayment(payment, input.providerPaymentId, { paymentMethod });
  }

  public async cancelPayment(
    userId: string,
    paymentId: string,
    reason: string,
  ): Promise<PaymentRecordDto> {
    const payment = await this.billingRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError("Payment order not found", 404, "PAYMENT_NOT_FOUND");
    }
    if (payment.userId !== userId) {
      throw new AppError("You are not authorized to cancel this payment", 403, "FORBIDDEN");
    }
    if (
      isPaymentSettledStatus(payment.status) ||
      payment.status === "refunded" ||
      payment.status === "partially_refunded"
    ) {
      throw new AppError(
        "Completed payments cannot be cancelled; request a refund instead",
        400,
        "CANNOT_CANCEL_SETTLED_PAYMENT",
      );
    }
    const updated =
      (await this.billingRepository.markPaymentState({
        paymentId: payment.id,
        status: "cancelled",
        failureReason: reason || "Checkout cancelled by student",
      })) ?? payment;
    return this.billingRepository.enrichPayment(updated);
  }

  public async retryPayment(userId: string, paymentId: string): Promise<CheckoutOrderPayloadDto> {
    const previous = await this.billingRepository.findPaymentById(paymentId);
    if (!previous) {
      throw new AppError("Original payment order not found", 404, "PAYMENT_NOT_FOUND");
    }
    if (previous.userId !== userId) {
      throw new AppError("You are not authorized to retry this payment", 403, "FORBIDDEN");
    }
    if (isPaymentSettledStatus(previous.status)) {
      throw new AppError("This order has already been paid", 409, "PAYMENT_ALREADY_COMPLETED");
    }

    let couponCode: string | undefined = previous.couponCode ?? undefined;
    if (couponCode && this.couponProvider) {
      const coupon = await this.couponProvider.findActiveCouponByCode(couponCode);
      if (!coupon) {
        couponCode = undefined;
      }
    }

    return this.createCheckoutOrder(userId, {
      itemType: previous.itemType === "course_purchase" ? "course" : "subscription",
      ...(previous.courseId ? { courseId: previous.courseId } : {}),
      ...(previous.planCode ? { planCode: previous.planCode } : {}),
      currency: previous.currency,
      ...(couponCode ? { couponCode } : {}),
    });
  }

  public async handlePaymentWebhook(
    rawBody: string,
    signatureHeader: string,
    payload: {
      eventId?: string;
      eventType?: string;
      providerOrderId?: string;
      providerPaymentId?: string;
      reason?: string;
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string | null;
            amount?: number;
            currency?: string;
            method?: string | null;
            status?: string;
            error_description?: string | null;
          };
        };
        order?: {
          entity?: {
            id?: string;
            amount?: number;
            amount_paid?: number;
            currency?: string;
          };
        };
        refund?: {
          entity?: {
            id?: string;
            payment_id?: string;
            amount?: number;
            status?: string;
            notes?: { reason?: string };
          };
        };
      };
    },
    eventIdHeader?: string,
  ): Promise<{ received: true; deduplicated: boolean }> {
    const valid = this.paymentGateway.verifyWebhookSignature(rawBody, signatureHeader);
    if (!valid) {
      throw new AppError("Invalid webhook signature", 401, "INVALID_WEBHOOK_SIGNATURE");
    }

    const rzpPayment = payload.payload?.payment?.entity;
    const rzpOrder = payload.payload?.order?.entity;
    const rzpRefund = payload.payload?.refund?.entity;

    const eventType = String(payload.eventType ?? payload.event ?? "").trim();
    const rawEventId =
      String(payload.eventId ?? eventIdHeader ?? "").trim() ||
      (eventType
        ? `wh_${crypto
            .createHash("sha256")
            .update(`${eventType}:${rawBody}`)
            .digest("hex")
            .slice(0, 24)}`
        : "");

    if (!rawEventId || !eventType) {
      throw new AppError("Webhook eventId and eventType are required", 400, "VALIDATION_ERROR");
    }

    if (await this.billingRepository.hasProcessedEventId(rawEventId)) {
      return { received: true, deduplicated: true };
    }

    const providerOrderId = String(
      payload.providerOrderId ?? rzpPayment?.order_id ?? rzpOrder?.id ?? "",
    ).trim();
    const providerPaymentId = String(
      payload.providerPaymentId ?? rzpPayment?.id ?? rzpRefund?.payment_id ?? "",
    ).trim();
    const reason = String(
      payload.reason ?? rzpPayment?.error_description ?? rzpRefund?.notes?.reason ?? "",
    ).trim();

    const payment =
      (providerOrderId
        ? await this.billingRepository.findPaymentByProviderOrderId(providerOrderId)
        : null) ??
      (providerPaymentId
        ? await this.billingRepository.findPaymentByProviderPaymentId(providerPaymentId)
        : null);

    if (!payment) {
      return { received: true, deduplicated: false };
    }

    if (
      eventType === "payment.captured" ||
      eventType === "order.paid" ||
      eventType === "subscription.renewed"
    ) {
      const entityAmount = rzpPayment?.amount ?? rzpOrder?.amount;
      const entityCurrency = rzpPayment?.currency ?? rzpOrder?.currency;
      const expectedSubunits = payment.amountSubunits || Math.round(payment.grossAmount * 100);
      if (typeof entityAmount === "number" && entityAmount !== expectedSubunits) {
        throw new AppError("Webhook payment amount mismatch", 400, "PAYMENT_AMOUNT_MISMATCH");
      }
      if (entityCurrency && entityCurrency.toUpperCase() !== payment.currency.toUpperCase()) {
        throw new AppError("Webhook payment currency mismatch", 400, "PAYMENT_CURRENCY_MISMATCH");
      }

      await this.finalizeCapturedPayment(
        payment,
        providerPaymentId || payment.providerPaymentId || `wh_${rawEventId}`,
        {
          eventId: rawEventId,
          paymentMethod: rzpPayment?.method ?? null,
        },
      );
    } else if (eventType === "payment.authorized") {
      await this.billingRepository.markPaymentState({
        paymentId: payment.id,
        status: "authorized",
        providerPaymentId: providerPaymentId || payment.providerPaymentId,
        paymentMethod: rzpPayment?.method ?? null,
        eventId: rawEventId,
      });
    } else if (eventType === "payment.failed") {
      await this.billingRepository.markPaymentFailed({
        paymentId: payment.id,
        providerPaymentId: providerPaymentId || payment.providerPaymentId,
        failureReason: reason || "Payment failed via webhook",
        eventId: rawEventId,
      });
    } else if (eventType === "refund.processed" || eventType === "refund.created") {
      const refundAmount =
        typeof rzpRefund?.amount === "number" ? roundCurrency(rzpRefund.amount / 100) : undefined;
      await this.executeRefundInternal(
        payment,
        "webhook-system",
        reason || "Refund processed via webhook",
        {
          eventId: rawEventId,
          refundId: rzpRefund?.id,
          amount: refundAmount,
          fromWebhook: true,
        },
      );
    }

    return { received: true, deduplicated: false };
  }

  public async getMyPayments(userId: string): Promise<PaymentRecordDto[]> {
    const list = await this.billingRepository.listUserPayments(userId);
    return Promise.all(list.map((p) => this.billingRepository.enrichPayment(p)));
  }

  public async getPaymentInvoice(
    viewerId: string,
    isAdmin: boolean,
    paymentId: string,
  ): Promise<InvoiceDto> {
    const payment = await this.billingRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError("Payment record not found", 404, "PAYMENT_NOT_FOUND");
    }
    if (payment.userId !== viewerId && !isAdmin) {
      throw new AppError("You do not have access to this invoice", 403, "FORBIDDEN");
    }

    const [buyer, course] = await Promise.all([
      this.authRepository.findUserById(payment.userId),
      payment.courseId
        ? this.courseRepository.findCourseById(payment.courseId)
        : Promise.resolve(null),
    ]);

    const itemDescription =
      payment.itemType === "course_purchase"
        ? `Course Purchase: ${course?.title ?? payment.courseId ?? "SkillSphere Course"}`
        : payment.planCode === "pro_annual"
          ? "SkillSphere Learner Pro Annual Subscription"
          : "SkillSphere Learner Pro Monthly Subscription";

    return {
      invoiceNumber: payment.invoiceNumber,
      issuedAt: payment.createdAt.toISOString(),
      buyerName: buyer?.fullName ?? "SkillSphere User",
      buyerEmail: buyer?.email ?? "",
      itemDescription,
      itemType: payment.itemType,
      currency: payment.currency,
      grossAmount: payment.grossAmount,
      platformFeeAmount: payment.platformFeeAmount,
      teacherNetAmount: payment.teacherNetAmount,
      status: payment.status,
      provider: payment.provider,
      providerOrderId: payment.providerOrderId,
      providerPaymentId: payment.providerPaymentId,
    };
  }

  public async getMySubscription(userId: string): Promise<{
    subscription: SubscriptionDto | null;
    tier: "free" | "pro";
  }> {
    const [user, subscription] = await Promise.all([
      this.authRepository.findUserById(userId),
      this.billingRepository.findSubscriptionByUserId(userId),
    ]);
    return {
      subscription,
      tier: user?.subscriptionTier === "pro" ? "pro" : "free",
    };
  }

  public async cancelMySubscription(
    userId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<SubscriptionDto> {
    const updated = await this.billingRepository.updateSubscriptionCancelFlag(
      userId,
      cancelAtPeriodEnd,
    );
    if (!updated) {
      throw new AppError("Active Pro subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    }
    return updated;
  }

  public async getTeacherEarnings(teacherId: string): Promise<TeacherEarningsSummaryDto> {
    const [settings, payments, payouts] = await Promise.all([
      this.billingRepository.getBillingSettings(),
      this.billingRepository.listTeacherPayments(teacherId),
      this.billingRepository.listTeacherPayouts(teacherId),
    ]);

    let totalGrossRevenue = 0;
    let totalPlatformFees = 0;
    let totalNetEarnings = 0;
    const byCourse = new Map<string, TeacherEarningEntryDto>();
    const byMonth = new Map<
      string,
      { month: string; grossRevenue: number; netEarnings: number; paidOrdersCount: number }
    >();

    for (const p of payments) {
      if (!p.courseId) continue;
      let entry = byCourse.get(p.courseId);
      if (!entry) {
        const course = await this.courseRepository.findCourseById(p.courseId);
        entry = {
          courseId: p.courseId,
          courseTitle: course?.title ?? "Course",
          grossRevenue: 0,
          platformFees: 0,
          netEarnings: 0,
          paidOrdersCount: 0,
          refundedOrdersCount: 0,
          currency: p.currency,
        };
        byCourse.set(p.courseId, entry);
      }

      if (isPaymentSettledStatus(p.status) || p.status === "partially_refunded") {
        const refundableRatio =
          p.grossAmount > 0
            ? Math.max(0, p.grossAmount - (p.refundedAmount ?? 0)) / p.grossAmount
            : 1;
        const effectiveGross = roundCurrency(p.grossAmount * refundableRatio);
        const effectiveFee = roundCurrency(p.platformFeeAmount * refundableRatio);
        const effectiveNet = roundCurrency(p.teacherNetAmount * refundableRatio);

        totalGrossRevenue = roundCurrency(totalGrossRevenue + effectiveGross);
        totalPlatformFees = roundCurrency(totalPlatformFees + effectiveFee);
        totalNetEarnings = roundCurrency(totalNetEarnings + effectiveNet);
        entry.grossRevenue = roundCurrency(entry.grossRevenue + effectiveGross);
        entry.platformFees = roundCurrency(entry.platformFees + effectiveFee);
        entry.netEarnings = roundCurrency(entry.netEarnings + effectiveNet);
        entry.paidOrdersCount += 1;

        const monthKey = (p.updatedAt ?? p.createdAt).toISOString().slice(0, 7);
        const existingMonth = byMonth.get(monthKey) ?? {
          month: monthKey,
          grossRevenue: 0,
          netEarnings: 0,
          paidOrdersCount: 0,
        };
        existingMonth.grossRevenue = roundCurrency(existingMonth.grossRevenue + effectiveGross);
        existingMonth.netEarnings = roundCurrency(existingMonth.netEarnings + effectiveNet);
        existingMonth.paidOrdersCount += 1;
        byMonth.set(monthKey, existingMonth);
      } else if (p.status === "refunded") {
        entry.refundedOrdersCount += 1;
      }
    }

    const totalPaidOut = roundCurrency(
      payouts.filter((po) => po.status !== "failed").reduce((sum, po) => sum + po.amount, 0),
    );
    const availableBalance = Math.max(0, roundCurrency(totalNetEarnings - totalPaidOut));
    const monthlyEarnings = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));

    return {
      currency: "INR",
      totalGrossRevenue,
      totalPlatformFees,
      totalNetEarnings,
      totalPaidOut,
      availableBalance,
      commissionPercent: settings.platformCommissionPercent,
      courseBreakdown: [...byCourse.values()],
      monthlyEarnings,
      payouts,
    };
  }

  public async adminUpdateSettings(
    adminId: string,
    input: UpdateBillingSettingsInput,
  ): Promise<BillingPlanConfigDto> {
    const updated = await this.billingRepository.updateBillingSettings(input, adminId);
    await this.courseRepository.createAuditLog({
      actorId: adminId,
      action: "billing_settings.updated",
      targetType: "billingSettings",
      targetId: "singleton",
      metadata: input,
    });
    return this.buildPlansDto(updated);
  }

  public async adminListPayments(): Promise<PaymentRecordDto[]> {
    const list = await this.billingRepository.listAllPayments();
    return Promise.all(list.map((p) => this.billingRepository.enrichPayment(p)));
  }

  private async executeRefundInternal(
    payment: StoredPaymentRecord,
    actorId: string,
    reason: string,
    options?: {
      eventId?: string;
      refundId?: string;
      amount?: number;
      fromWebhook?: boolean;
    },
  ): Promise<PaymentRecordDto> {
    if (payment.status === "refunded") {
      return this.billingRepository.enrichPayment(payment);
    }
    if (!isPaymentRefundableStatus(payment.status)) {
      throw new AppError(
        "Only captured or partially refunded orders can be refunded",
        400,
        "CANNOT_REFUND",
      );
    }

    const remainingRefundable = roundCurrency(payment.grossAmount - (payment.refundedAmount ?? 0));
    if (remainingRefundable <= 0) {
      throw new AppError("This order has already been fully refunded", 400, "ALREADY_REFUNDED");
    }

    const requestedAmount =
      typeof options?.amount === "number" ? roundCurrency(options.amount) : remainingRefundable;
    if (requestedAmount <= 0 || requestedAmount > remainingRefundable) {
      throw new AppError(
        `Refund amount must be between 0.01 and ${remainingRefundable} ${payment.currency}`,
        400,
        "INVALID_REFUND_AMOUNT",
      );
    }

    if (options?.refundId && payment.refunds.some((r) => r.refundId === options.refundId)) {
      return this.billingRepository.enrichPayment(payment);
    }

    let gatewayRefundId = options?.refundId;
    let refundStatus: "pending" | "processed" | "failed" = "processed";
    if (!options?.fromWebhook && this.paymentGateway.createRefund && payment.providerPaymentId) {
      const gatewayRes = await this.paymentGateway.createRefund({
        providerPaymentId: payment.providerPaymentId,
        amountSubunits: Math.round(requestedAmount * 100),
        receipt: `${payment.invoiceNumber}-RF-${payment.refunds.length + 1}`,
        notes: {
          internalPaymentId: payment.id,
          reason,
        },
      });
      gatewayRefundId = gatewayRes.refundId;
      refundStatus = gatewayRes.status;
    }

    const nextRefundedTotal = roundCurrency((payment.refundedAmount ?? 0) + requestedAmount);
    const isFullRefund = nextRefundedTotal >= payment.grossAmount;
    const refunded = await this.billingRepository.markPaymentRefunded({
      paymentId: payment.id,
      reason,
      refundId: gatewayRefundId,
      amount: requestedAmount,
      nextStatus: isFullRefund ? "refunded" : "partially_refunded",
      refundStatus,
      eventId: options?.eventId,
    });

    if (isFullRefund) {
      if (payment.itemType === "course_purchase" && payment.courseId) {
        await this.learningRepository.revokeEnrollment(payment.userId, payment.courseId);
        await this.learningRepository.revokeCertificatesForCourseUser(
          payment.userId,
          payment.courseId,
        );
      } else if (payment.itemType === "subscription") {
        await this.billingRepository.updateSubscriptionStatus(payment.userId, "cancelled");
        await this.authRepository.updateUserSubscriptionTier(payment.userId, "free");
      }
    }

    await this.courseRepository.createAuditLog({
      actorId,
      action: isFullRefund ? "payment.refunded" : "payment.partially_refunded",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        invoiceNumber: payment.invoiceNumber,
        reason,
        refundAmount: requestedAmount,
        totalRefundedAmount: nextRefundedTotal,
        grossAmount: payment.grossAmount,
        refundId: gatewayRefundId,
      },
    });

    await this.notifications?.notifyUsers([
      {
        userId: payment.userId,
        type: "billing",
        title: isFullRefund
          ? `Refund processed · ${payment.invoiceNumber}`
          : `Partial refund issued · ${payment.invoiceNumber}`,
        body: `Refund of ${payment.currency} ${requestedAmount} initiated (${reason}).`,
        link: "/billing",
      },
    ]);

    return this.billingRepository.enrichPayment(refunded!);
  }

  public async adminRefundPayment(
    adminId: string,
    paymentId: string,
    input: RefundPaymentInput | string,
  ): Promise<PaymentRecordDto> {
    const payment = await this.billingRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError("Payment not found", 404, "PAYMENT_NOT_FOUND");
    }
    const reason = typeof input === "string" ? input : input.reason;
    const amount = typeof input === "string" ? undefined : input.amount;
    return this.executeRefundInternal(payment, adminId, reason, { amount });
  }

  public async adminListPayouts(): Promise<TeacherPayoutDto[]> {
    return this.billingRepository.listAllPayouts();
  }

  public async adminCreatePayout(
    adminId: string,
    input: CreateTeacherPayoutInput,
  ): Promise<TeacherPayoutDto> {
    const teacher = await this.authRepository.findUserById(input.teacherId);
    if (!teacher || !teacher.capabilities.teacher) {
      throw new AppError("Target user is not an approved teacher", 404, "TEACHER_NOT_FOUND");
    }

    const earnings = await this.getTeacherEarnings(teacher.id);
    if (input.amount > earnings.availableBalance) {
      throw new AppError(
        `Payout exceeds available withdrawable balance (${earnings.availableBalance} ${earnings.currency})`,
        400,
        "INSUFFICIENT_BALANCE",
      );
    }

    const payout = await this.billingRepository.createPayout({
      teacherId: teacher.id,
      amount: roundCurrency(input.amount),
      currency: input.currency,
      payoutMethodSummary: input.payoutMethodSummary,
      payoutReference: input.payoutReference,
      processedBy: adminId,
      notes: input.notes,
    });

    await this.courseRepository.createAuditLog({
      actorId: adminId,
      action: "teacher_payout.recorded",
      targetType: "payout",
      targetId: payout.id,
      metadata: {
        teacherId: teacher.id,
        amount: payout.amount,
        currency: payout.currency,
        payoutReference: payout.payoutReference,
      },
    });

    return payout;
  }
}
