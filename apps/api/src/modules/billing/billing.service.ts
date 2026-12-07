import crypto from "node:crypto";
import type {
  BillingPlanConfigDto,
  CheckoutOrderPayloadDto,
  CouponDto,
  CourseCurrency,
  InstitutionalInquiryDto,
  InvoiceDto,
  PaymentRecordDto,
  SubscriptionDto,
  TeacherEarningEntryDto,
  TeacherEarningsSummaryDto,
  TeacherPayoutDto,
} from "@skillsphere/shared-types";
import type {
  CreateCheckoutOrderInput,
  CreateTeacherPayoutInput,
  InstitutionalInquiryInput,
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
    let baseAmount = 0;
    let discountAmount = 0;
    let appliedCouponCode: string | null = null;
    let grossAmount = 0;
    let platformFeeAmount = 0;
    let teacherNetAmount = 0;
    let currency: CourseCurrency = input.currency;
    let commissionPercent = settings.platformCommissionPercent;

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
      if (currency === "INR") {
        baseAmount = planCode === "pro_annual" ? settings.proAnnualInr : settings.proMonthlyInr;
      } else {
        baseAmount = planCode === "pro_annual" ? settings.proAnnualUsd : settings.proMonthlyUsd;
      }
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
      discountAmount = Math.min(roundCurrency(Math.max(0, baseAmount - 1)), computedDiscount);
      appliedCouponCode = coupon.code;
    }

    grossAmount = Math.max(1, roundCurrency(baseAmount - discountAmount));
    if (itemType === "course_purchase") {
      platformFeeAmount = roundCurrency((grossAmount * commissionPercent) / 100);
      teacherNetAmount = roundCurrency(grossAmount - platformFeeAmount);
    } else {
      platformFeeAmount = grossAmount;
      teacherNetAmount = 0;
    }

    const gatewayOrder = await this.paymentGateway.createOrder({
      orderId: paymentId,
      amount: grossAmount,
      currency,
      receipt: invoiceNumber,
    });

    const created = await this.billingRepository.createPayment({
      id: paymentId,
      invoiceNumber,
      userId,
      itemType,
      courseId,
      planCode,
      teacherId,
      grossAmount,
      discountAmount,
      couponCode: appliedCouponCode,
      platformFeeAmount,
      teacherNetAmount,
      currency,
      provider: gatewayOrder.providerName,
      providerOrderId: gatewayOrder.providerOrderId,
    });

    return {
      payment: await this.billingRepository.enrichPayment(created),
      provider: gatewayOrder.providerName,
      ...(gatewayOrder.sandboxPaymentId ? { sandboxPaymentId: gatewayOrder.sandboxPaymentId } : {}),
      ...(gatewayOrder.sandboxSignature ? { sandboxSignature: gatewayOrder.sandboxSignature } : {}),
    };
  }

  private async finalizeCapturedPayment(
    payment: StoredPaymentRecord,
    providerPaymentId: string,
    eventId?: string,
  ): Promise<{
    payment: PaymentRecordDto;
    subscription: SubscriptionDto | null;
    enrolledCourseSlug: string | null;
  }> {
    const wasAlreadyPaid = payment.status === "paid";
    const updated =
      (await this.billingRepository.markPaymentPaid({
        paymentId: payment.id,
        providerPaymentId,
        eventId,
      })) ?? payment;

    let subscription: SubscriptionDto | null = null;
    let enrolledCourseSlug: string | null = null;

    if (updated.itemType === "course_purchase" && updated.courseId) {
      const course = await this.courseRepository.findCourseById(updated.courseId);
      if (course) {
        enrolledCourseSlug = course.slug;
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
        },
      });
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

    if (payment.status === "paid") {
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
      throw new AppError(
        "Invalid payment verification signature",
        400,
        "INVALID_PAYMENT_SIGNATURE",
      );
    }

    return this.finalizeCapturedPayment(payment, input.providerPaymentId);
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
    },
  ): Promise<{ received: true; deduplicated: boolean }> {
    const valid = this.paymentGateway.verifyWebhookSignature(rawBody, signatureHeader);
    if (!valid) {
      throw new AppError("Invalid webhook signature", 401, "INVALID_WEBHOOK_SIGNATURE");
    }

    const eventId = String(payload.eventId ?? "").trim();
    const eventType = String(payload.eventType ?? "").trim();
    if (!eventId || !eventType) {
      throw new AppError("Webhook eventId and eventType are required", 400, "VALIDATION_ERROR");
    }

    if (await this.billingRepository.hasProcessedEventId(eventId)) {
      return { received: true, deduplicated: true };
    }

    const payment =
      (payload.providerOrderId
        ? await this.billingRepository.findPaymentByProviderOrderId(payload.providerOrderId)
        : null) ??
      (payload.providerPaymentId
        ? await this.billingRepository.findPaymentByProviderPaymentId(payload.providerPaymentId)
        : null);

    if (!payment) {
      return { received: true, deduplicated: false };
    }

    if (eventType === "payment.captured" || eventType === "subscription.renewed") {
      await this.finalizeCapturedPayment(
        payment,
        payload.providerPaymentId || payment.providerPaymentId || `wh_${eventId}`,
        eventId,
      );
    } else if (eventType === "payment.failed") {
      await this.billingRepository.markPaymentFailed({
        paymentId: payment.id,
        failureReason: payload.reason || "Payment failed via webhook",
        eventId,
      });
    } else if (eventType === "refund.processed") {
      await this.executeRefundInternal(
        payment,
        "webhook-system",
        payload.reason || "Refund processed via webhook",
        eventId,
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

      if (p.status === "paid") {
        totalGrossRevenue = roundCurrency(totalGrossRevenue + p.grossAmount);
        totalPlatformFees = roundCurrency(totalPlatformFees + p.platformFeeAmount);
        totalNetEarnings = roundCurrency(totalNetEarnings + p.teacherNetAmount);
        entry.grossRevenue = roundCurrency(entry.grossRevenue + p.grossAmount);
        entry.platformFees = roundCurrency(entry.platformFees + p.platformFeeAmount);
        entry.netEarnings = roundCurrency(entry.netEarnings + p.teacherNetAmount);
        entry.paidOrdersCount += 1;

        const monthKey = (p.updatedAt ?? p.createdAt).toISOString().slice(0, 7);
        const existingMonth = byMonth.get(monthKey) ?? {
          month: monthKey,
          grossRevenue: 0,
          netEarnings: 0,
          paidOrdersCount: 0,
        };
        existingMonth.grossRevenue = roundCurrency(existingMonth.grossRevenue + p.grossAmount);
        existingMonth.netEarnings = roundCurrency(existingMonth.netEarnings + p.teacherNetAmount);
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
    eventId?: string,
  ): Promise<PaymentRecordDto> {
    if (payment.status === "refunded") {
      return this.billingRepository.enrichPayment(payment);
    }
    if (payment.status !== "paid") {
      throw new AppError("Only captured paid orders can be refunded", 400, "CANNOT_REFUND");
    }

    const refunded = await this.billingRepository.markPaymentRefunded({
      paymentId: payment.id,
      reason,
      eventId,
    });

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

    await this.courseRepository.createAuditLog({
      actorId,
      action: "payment.refunded",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        invoiceNumber: payment.invoiceNumber,
        reason,
        amount: payment.grossAmount,
      },
    });

    return this.billingRepository.enrichPayment(refunded!);
  }

  public async adminRefundPayment(
    adminId: string,
    paymentId: string,
    reason: string,
  ): Promise<PaymentRecordDto> {
    const payment = await this.billingRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError("Payment not found", 404, "PAYMENT_NOT_FOUND");
    }
    return this.executeRefundInternal(payment, adminId, reason);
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
