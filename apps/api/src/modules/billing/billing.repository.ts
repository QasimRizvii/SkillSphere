import crypto from "node:crypto";
import { COURSE_ENDPOINTS } from "@skillsphere/api-contracts";
import type {
  CourseCurrency,
  InstitutionalInquiryDto,
  PaymentGatewayMode,
  PaymentRecordDto,
  PaymentRefundEntryDto,
  PaymentStatus,
  SubscriptionDto,
  SubscriptionStatus,
  TeacherPayoutDto,
} from "@skillsphere/shared-types";
import type { UpdateBillingSettingsInput } from "@skillsphere/validation";
import mongoose from "mongoose";
import {
  BillingSettingsModel,
  InstitutionalInquiryModel,
  PaymentModel,
  PayoutModel,
  SubscriptionModel,
} from "../../database/models/index.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ICourseRepository } from "../courses/course.repository.js";

export interface StoredBillingSettingsRecord {
  proMonthlyInr: number;
  proAnnualInr: number;
  proMonthlyUsd: number;
  proAnnualUsd: number;
  platformCommissionPercent: number;
  updatedAt: Date;
}

export interface StoredPaymentRefundRecord {
  refundId: string;
  amount: number;
  reason: string;
  status: "pending" | "processed" | "failed";
  createdAt: Date;
}

export interface StoredPaymentRecord {
  id: string;
  invoiceNumber: string;
  userId: string;
  itemType: "course_purchase" | "subscription";
  courseId: string | null;
  planCode: "pro_monthly" | "pro_annual" | null;
  teacherId: string | null;
  originalAmount: number;
  grossAmount: number;
  amountSubunits: number;
  discountAmount: number;
  couponCode: string | null;
  platformFeeAmount: number;
  teacherNetAmount: number;
  currency: CourseCurrency;
  provider: string;
  mode: PaymentGatewayMode;
  providerOrderId: string;
  providerPaymentId: string | null;
  paymentMethod: string | null;
  status: PaymentStatus;
  failureReason: string | null;
  refundedAt: Date | null;
  refundReason: string | null;
  refundedAmount: number;
  refunds: StoredPaymentRefundRecord[];
  cancelledAt: Date | null;
  processedEventIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredSubscriptionRecord {
  id: string;
  userId: string;
  planCode: "pro_monthly" | "pro_annual";
  status: SubscriptionStatus;
  currency: CourseCurrency;
  amountPaid: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  latestPaymentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBillingRepository {
  getBillingSettings(): Promise<StoredBillingSettingsRecord>;
  updateBillingSettings(
    input: UpdateBillingSettingsInput,
    adminId: string,
  ): Promise<StoredBillingSettingsRecord>;

  allocatePaymentId(): string;
  createPayment(input: {
    id: string;
    invoiceNumber: string;
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    teacherId: string | null;
    originalAmount?: number;
    grossAmount: number;
    amountSubunits?: number;
    discountAmount?: number;
    couponCode?: string | null;
    platformFeeAmount: number;
    teacherNetAmount: number;
    currency: CourseCurrency;
    provider: string;
    mode?: PaymentGatewayMode;
    providerOrderId: string;
  }): Promise<StoredPaymentRecord>;
  findReusableOpenOrder(input: {
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    currency: CourseCurrency;
    couponCode: string | null;
    grossAmount: number;
    provider: string;
    mode: PaymentGatewayMode;
  }): Promise<StoredPaymentRecord | null>;
  cancelStaleOpenOrders(input: {
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    excludePaymentId?: string;
  }): Promise<void>;
  findPaymentById(paymentId: string): Promise<StoredPaymentRecord | null>;
  findPaymentByProviderOrderId(providerOrderId: string): Promise<StoredPaymentRecord | null>;
  findPaymentByProviderPaymentId(providerPaymentId: string): Promise<StoredPaymentRecord | null>;
  listUserPayments(userId: string): Promise<StoredPaymentRecord[]>;
  listTeacherPayments(teacherId: string): Promise<StoredPaymentRecord[]>;
  listAllPayments(): Promise<StoredPaymentRecord[]>;
  hasProcessedEventId(eventId: string): Promise<boolean>;
  markPaymentCaptured(input: {
    paymentId: string;
    providerPaymentId: string;
    paymentMethod?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null>;
  markPaymentPaid(input: {
    paymentId: string;
    providerPaymentId: string;
    paymentMethod?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null>;
  markPaymentState(input: {
    paymentId: string;
    status: "pending" | "authorized" | "cancelled";
    providerPaymentId?: string | null;
    paymentMethod?: string | null;
    failureReason?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null>;
  markPaymentFailed(input: {
    paymentId: string;
    failureReason: string;
    providerPaymentId?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null>;
  markPaymentRefunded(input: {
    paymentId: string;
    reason: string;
    refundId?: string;
    amount?: number;
    nextStatus?: "refunded" | "partially_refunded";
    refundStatus?: "pending" | "processed" | "failed";
    eventId?: string;
  }): Promise<StoredPaymentRecord | null>;
  enrichPayment(record: StoredPaymentRecord): Promise<PaymentRecordDto>;

  upsertSubscription(input: {
    userId: string;
    planCode: "pro_monthly" | "pro_annual";
    status: SubscriptionStatus;
    currency: CourseCurrency;
    amountPaid: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    latestPaymentId: string | null;
  }): Promise<SubscriptionDto>;
  findSubscriptionByUserId(userId: string): Promise<SubscriptionDto | null>;
  updateSubscriptionCancelFlag(
    userId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<SubscriptionDto | null>;
  updateSubscriptionStatus(userId: string, status: SubscriptionStatus): Promise<void>;

  createPayout(input: {
    teacherId: string;
    amount: number;
    currency: CourseCurrency;
    payoutMethodSummary: string;
    payoutReference: string;
    processedBy: string;
    notes: string;
  }): Promise<TeacherPayoutDto>;
  listTeacherPayouts(teacherId: string): Promise<TeacherPayoutDto[]>;
  listAllPayouts(): Promise<TeacherPayoutDto[]>;

  createInstitutionalInquiry(input: {
    organizationName: string;
    contactName: string;
    contactEmail: string;
    seatCount: number;
    notes: string;
  }): Promise<InstitutionalInquiryDto>;
  listAllInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]>;
  updateInstitutionalInquiryStatus(
    id: string,
    status: "new" | "contacted" | "closed",
    adminNotes?: string,
  ): Promise<InstitutionalInquiryDto | null>;
}

const DEFAULT_SETTINGS: StoredBillingSettingsRecord = {
  proMonthlyInr: 149,
  proAnnualInr: 1188,
  proMonthlyUsd: 5,
  proAnnualUsd: 48,
  platformCommissionPercent: 20,
  updatedAt: new Date(),
};

function isObjectIdString(value: string): boolean {
  return mongoose.Types.ObjectId.isValid(value) && /^[a-fA-F0-9]{24}$/.test(value);
}

export class MongoBillingRepository implements IBillingRepository {
  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
  ) {}

  public async getBillingSettings(): Promise<StoredBillingSettingsRecord> {
    const existing = await BillingSettingsModel.findOne({ key: "singleton" }).lean();
    if (!existing) {
      const created = await BillingSettingsModel.create({
        key: "singleton",
        proMonthlyInr: DEFAULT_SETTINGS.proMonthlyInr,
        proAnnualInr: DEFAULT_SETTINGS.proAnnualInr,
        proMonthlyUsd: DEFAULT_SETTINGS.proMonthlyUsd,
        proAnnualUsd: DEFAULT_SETTINGS.proAnnualUsd,
        platformCommissionPercent: DEFAULT_SETTINGS.platformCommissionPercent,
      });
      return {
        proMonthlyInr: created.proMonthlyInr,
        proAnnualInr: created.proAnnualInr,
        proMonthlyUsd: created.proMonthlyUsd,
        proAnnualUsd: created.proAnnualUsd,
        platformCommissionPercent: created.platformCommissionPercent,
        updatedAt: created.updatedAt,
      };
    }
    return {
      proMonthlyInr: existing.proMonthlyInr,
      proAnnualInr: existing.proAnnualInr,
      proMonthlyUsd: existing.proMonthlyUsd,
      proAnnualUsd: existing.proAnnualUsd,
      platformCommissionPercent: existing.platformCommissionPercent,
      updatedAt: existing.updatedAt,
    };
  }

  public async updateBillingSettings(
    input: UpdateBillingSettingsInput,
    adminId: string,
  ): Promise<StoredBillingSettingsRecord> {
    const updated = await BillingSettingsModel.findOneAndUpdate(
      { key: "singleton" },
      {
        $set: {
          proMonthlyInr: input.proMonthlyInr,
          proAnnualInr: input.proAnnualInr,
          proMonthlyUsd: input.proMonthlyUsd,
          proAnnualUsd: input.proAnnualUsd,
          platformCommissionPercent: input.platformCommissionPercent,
          updatedBy: isObjectIdString(adminId) ? new mongoose.Types.ObjectId(adminId) : null,
        },
      },
      { upsert: true, new: true },
    ).lean();
    return {
      proMonthlyInr: updated.proMonthlyInr,
      proAnnualInr: updated.proAnnualInr,
      proMonthlyUsd: updated.proMonthlyUsd,
      proAnnualUsd: updated.proAnnualUsd,
      platformCommissionPercent: updated.platformCommissionPercent,
      updatedAt: updated.updatedAt,
    };
  }

  public allocatePaymentId(): string {
    return new mongoose.Types.ObjectId().toString();
  }

  private mapPayment(doc: {
    _id: mongoose.Types.ObjectId;
    invoiceNumber: string;
    userId: mongoose.Types.ObjectId;
    itemType: "course_purchase" | "subscription";
    courseId: mongoose.Types.ObjectId | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    teacherId: mongoose.Types.ObjectId | null;
    originalAmount?: number;
    grossAmount: number;
    amountSubunits?: number;
    discountAmount?: number;
    couponCode?: string | null;
    platformFeeAmount: number;
    teacherNetAmount: number;
    currency: CourseCurrency;
    provider: string;
    mode?: PaymentGatewayMode;
    providerOrderId: string;
    providerPaymentId: string | null;
    paymentMethod?: string | null;
    status: PaymentStatus;
    failureReason: string | null;
    refundedAt: Date | null;
    refundReason: string | null;
    refundedAmount?: number;
    refunds?: Array<{
      refundId: string;
      amount: number;
      reason: string;
      status: "pending" | "processed" | "failed";
      createdAt: Date;
    }>;
    cancelledAt?: Date | null;
    processedEventIds: string[];
    createdAt: Date;
    updatedAt: Date;
  }): StoredPaymentRecord {
    return {
      id: doc._id.toString(),
      invoiceNumber: doc.invoiceNumber,
      userId: doc.userId.toString(),
      itemType: doc.itemType,
      courseId: doc.courseId ? doc.courseId.toString() : null,
      planCode: doc.planCode,
      teacherId: doc.teacherId ? doc.teacherId.toString() : null,
      originalAmount: doc.originalAmount ?? doc.grossAmount + (doc.discountAmount ?? 0),
      grossAmount: doc.grossAmount,
      amountSubunits: doc.amountSubunits ?? Math.round(doc.grossAmount * 100),
      discountAmount: doc.discountAmount ?? 0,
      couponCode: doc.couponCode ?? null,
      platformFeeAmount: doc.platformFeeAmount,
      teacherNetAmount: doc.teacherNetAmount,
      currency: doc.currency,
      provider: doc.provider,
      mode: doc.mode ?? (doc.provider === "sandbox" ? "sandbox" : "test"),
      providerOrderId: doc.providerOrderId,
      providerPaymentId: doc.providerPaymentId,
      paymentMethod: doc.paymentMethod ?? null,
      status: doc.status,
      failureReason: doc.failureReason,
      refundedAt: doc.refundedAt,
      refundReason: doc.refundReason,
      refundedAmount: doc.refundedAmount ?? 0,
      refunds: Array.isArray(doc.refunds)
        ? doc.refunds.map((r) => ({
            refundId: r.refundId,
            amount: r.amount,
            reason: r.reason,
            status: r.status ?? "processed",
            createdAt: r.createdAt ?? new Date(),
          }))
        : [],
      cancelledAt: doc.cancelledAt ?? null,
      processedEventIds: [...doc.processedEventIds],
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  public async createPayment(input: {
    id: string;
    invoiceNumber: string;
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    teacherId: string | null;
    originalAmount?: number;
    grossAmount: number;
    amountSubunits?: number;
    discountAmount?: number;
    couponCode?: string | null;
    platformFeeAmount: number;
    teacherNetAmount: number;
    currency: CourseCurrency;
    provider: string;
    mode?: PaymentGatewayMode;
    providerOrderId: string;
  }): Promise<StoredPaymentRecord> {
    const doc = await PaymentModel.create({
      _id: isObjectIdString(input.id) ? new mongoose.Types.ObjectId(input.id) : undefined,
      invoiceNumber: input.invoiceNumber,
      userId: new mongoose.Types.ObjectId(input.userId),
      itemType: input.itemType,
      courseId:
        input.courseId && isObjectIdString(input.courseId)
          ? new mongoose.Types.ObjectId(input.courseId)
          : null,
      planCode: input.planCode,
      teacherId:
        input.teacherId && isObjectIdString(input.teacherId)
          ? new mongoose.Types.ObjectId(input.teacherId)
          : null,
      originalAmount: input.originalAmount ?? input.grossAmount,
      grossAmount: input.grossAmount,
      amountSubunits: input.amountSubunits ?? Math.round(input.grossAmount * 100),
      discountAmount: input.discountAmount ?? 0,
      couponCode: input.couponCode ?? null,
      platformFeeAmount: input.platformFeeAmount,
      teacherNetAmount: input.teacherNetAmount,
      currency: input.currency,
      provider: input.provider,
      mode: input.mode ?? (input.provider === "sandbox" ? "sandbox" : "test"),
      providerOrderId: input.providerOrderId,
      status: "created",
    });
    return this.mapPayment(doc);
  }

  public async findReusableOpenOrder(input: {
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    currency: CourseCurrency;
    couponCode: string | null;
    grossAmount: number;
    provider: string;
    mode: PaymentGatewayMode;
  }): Promise<StoredPaymentRecord | null> {
    if (!isObjectIdString(input.userId)) return null;
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(input.userId),
      itemType: input.itemType,
      currency: input.currency,
      couponCode: input.couponCode ?? null,
      grossAmount: input.grossAmount,
      provider: input.provider,
      mode: input.mode,
      status: "created",
      createdAt: { $gte: thirtyMinsAgo },
    };
    if (input.courseId && isObjectIdString(input.courseId)) {
      filter.courseId = new mongoose.Types.ObjectId(input.courseId);
    } else {
      filter.courseId = null;
    }
    filter.planCode = input.planCode ?? null;
    const doc = await PaymentModel.findOne(filter).sort({ createdAt: -1 }).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async cancelStaleOpenOrders(input: {
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    excludePaymentId?: string;
  }): Promise<void> {
    if (!isObjectIdString(input.userId)) return;
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(input.userId),
      itemType: input.itemType,
      status: "created",
      courseId:
        input.courseId && isObjectIdString(input.courseId)
          ? new mongoose.Types.ObjectId(input.courseId)
          : null,
      planCode: input.planCode ?? null,
    };
    if (input.excludePaymentId && isObjectIdString(input.excludePaymentId)) {
      filter._id = { $ne: new mongoose.Types.ObjectId(input.excludePaymentId) };
    }
    await PaymentModel.updateMany(filter, {
      $set: {
        status: "cancelled",
        cancelledAt: new Date(),
        failureReason: "Superseded by newer checkout attempt",
      },
    });
  }

  public async findPaymentById(paymentId: string): Promise<StoredPaymentRecord | null> {
    if (!isObjectIdString(paymentId)) return null;
    const doc = await PaymentModel.findById(paymentId).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async findPaymentByProviderOrderId(
    providerOrderId: string,
  ): Promise<StoredPaymentRecord | null> {
    const doc = await PaymentModel.findOne({ providerOrderId }).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async findPaymentByProviderPaymentId(
    providerPaymentId: string,
  ): Promise<StoredPaymentRecord | null> {
    const doc = await PaymentModel.findOne({ providerPaymentId }).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async listUserPayments(userId: string): Promise<StoredPaymentRecord[]> {
    if (!isObjectIdString(userId)) return [];
    const docs = await PaymentModel.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return docs.map((d) => this.mapPayment(d));
  }

  public async listTeacherPayments(teacherId: string): Promise<StoredPaymentRecord[]> {
    if (!isObjectIdString(teacherId)) return [];
    const docs = await PaymentModel.find({ teacherId: new mongoose.Types.ObjectId(teacherId) })
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();
    return docs.map((d) => this.mapPayment(d));
  }

  public async listAllPayments(): Promise<StoredPaymentRecord[]> {
    const docs = await PaymentModel.find().sort({ createdAt: -1 }).limit(200).lean();
    return docs.map((d) => this.mapPayment(d));
  }

  public async hasProcessedEventId(eventId: string): Promise<boolean> {
    const exists = await PaymentModel.exists({ processedEventIds: eventId });
    return Boolean(exists);
  }

  public async markPaymentCaptured(input: {
    paymentId: string;
    providerPaymentId: string;
    paymentMethod?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    if (!isObjectIdString(input.paymentId)) return null;
    const doc = await PaymentModel.findByIdAndUpdate(
      input.paymentId,
      {
        $set: {
          status: "captured",
          providerPaymentId: input.providerPaymentId,
          ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
          failureReason: null,
        },
        ...(input.eventId ? { $addToSet: { processedEventIds: input.eventId } } : {}),
      },
      { new: true },
    ).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async markPaymentPaid(input: {
    paymentId: string;
    providerPaymentId: string;
    paymentMethod?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    return this.markPaymentCaptured(input);
  }

  public async markPaymentState(input: {
    paymentId: string;
    status: "pending" | "authorized" | "cancelled";
    providerPaymentId?: string | null;
    paymentMethod?: string | null;
    failureReason?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    if (!isObjectIdString(input.paymentId)) return null;
    const updates: Record<string, unknown> = {
      status: input.status,
    };
    if (input.providerPaymentId) updates.providerPaymentId = input.providerPaymentId;
    if (input.paymentMethod) updates.paymentMethod = input.paymentMethod;
    if (input.failureReason !== undefined) updates.failureReason = input.failureReason;
    if (input.status === "cancelled") updates.cancelledAt = new Date();
    const doc = await PaymentModel.findByIdAndUpdate(
      input.paymentId,
      {
        $set: updates,
        ...(input.eventId ? { $addToSet: { processedEventIds: input.eventId } } : {}),
      },
      { new: true },
    ).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async markPaymentFailed(input: {
    paymentId: string;
    failureReason: string;
    providerPaymentId?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    if (!isObjectIdString(input.paymentId)) return null;
    const doc = await PaymentModel.findByIdAndUpdate(
      input.paymentId,
      {
        $set: {
          status: "failed",
          failureReason: input.failureReason,
          ...(input.providerPaymentId ? { providerPaymentId: input.providerPaymentId } : {}),
        },
        ...(input.eventId ? { $addToSet: { processedEventIds: input.eventId } } : {}),
      },
      { new: true },
    ).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async markPaymentRefunded(input: {
    paymentId: string;
    reason: string;
    refundId?: string;
    amount?: number;
    nextStatus?: "refunded" | "partially_refunded";
    refundStatus?: "pending" | "processed" | "failed";
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    if (!isObjectIdString(input.paymentId)) return null;
    const existing = await this.findPaymentById(input.paymentId);
    if (!existing) return null;
    const refundAmount = Number(
      (input.amount ?? existing.grossAmount - existing.refundedAmount).toFixed(2),
    );
    const nextRefundedAmount = Number(
      Math.min(existing.grossAmount, existing.refundedAmount + Math.max(0, refundAmount)).toFixed(
        2,
      ),
    );
    const nextStatus =
      input.nextStatus ??
      (nextRefundedAmount >= existing.grossAmount ? "refunded" : "partially_refunded");
    const refundEntry: StoredPaymentRefundRecord = {
      refundId: input.refundId ?? `rfnd_${crypto.randomBytes(6).toString("hex")}`,
      amount: Math.max(0, refundAmount),
      reason: input.reason,
      status: input.refundStatus ?? "processed",
      createdAt: new Date(),
    };

    const doc = await PaymentModel.findByIdAndUpdate(
      input.paymentId,
      {
        $set: {
          status: nextStatus,
          refundedAt: new Date(),
          refundReason: input.reason,
          refundedAmount: nextRefundedAmount,
        },
        $push: { refunds: refundEntry },
        ...(input.eventId ? { $addToSet: { processedEventIds: input.eventId } } : {}),
      },
      { new: true },
    ).lean();
    return doc ? this.mapPayment(doc) : null;
  }

  public async enrichPayment(record: StoredPaymentRecord): Promise<PaymentRecordDto> {
    const [course, student] = await Promise.all([
      record.courseId ? this.courseRepo.findCourseById(record.courseId) : Promise.resolve(null),
      this.authRepo.findUserById(record.userId),
    ]);
    return {
      id: record.id,
      invoiceNumber: record.invoiceNumber,
      userId: record.userId,
      ...(student ? { studentName: student.fullName, studentEmail: student.email } : {}),
      itemType: record.itemType,
      courseId: record.courseId,
      ...(course
        ? {
            courseTitle: course.title,
            courseSlug: course.slug,
            courseThumbnailUrl: course.thumbnailStorageKey
              ? COURSE_ENDPOINTS.thumbnail(course.thumbnailStorageKey)
              : null,
          }
        : {}),
      planCode: record.planCode,
      teacherId: record.teacherId,
      originalAmount: record.originalAmount,
      grossAmount: record.grossAmount,
      amountSubunits: record.amountSubunits,
      discountAmount: record.discountAmount ?? 0,
      couponCode: record.couponCode ?? null,
      platformFeeAmount: record.platformFeeAmount,
      teacherNetAmount: record.teacherNetAmount,
      currency: record.currency,
      provider: record.provider,
      mode: record.mode,
      providerOrderId: record.providerOrderId,
      providerPaymentId: record.providerPaymentId,
      paymentMethod: record.paymentMethod,
      status: record.status,
      failureReason: record.failureReason,
      refundedAt: record.refundedAt ? record.refundedAt.toISOString() : null,
      refundReason: record.refundReason,
      refundedAmount: record.refundedAmount,
      refunds: record.refunds.map<PaymentRefundEntryDto>((r) => ({
        refundId: r.refundId,
        amount: r.amount,
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
      cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private mapSubscription(doc: {
    _id: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    planCode: "pro_monthly" | "pro_annual";
    status: SubscriptionStatus;
    currency: CourseCurrency;
    amountPaid: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    latestPaymentId: mongoose.Types.ObjectId | null;
    createdAt: Date;
    updatedAt: Date;
  }): SubscriptionDto {
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      planCode: doc.planCode,
      status: doc.status,
      currency: doc.currency,
      amountPaid: doc.amountPaid,
      currentPeriodStart: doc.currentPeriodStart.toISOString(),
      currentPeriodEnd: doc.currentPeriodEnd.toISOString(),
      cancelAtPeriodEnd: doc.cancelAtPeriodEnd,
      latestPaymentId: doc.latestPaymentId ? doc.latestPaymentId.toString() : null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async upsertSubscription(input: {
    userId: string;
    planCode: "pro_monthly" | "pro_annual";
    status: SubscriptionStatus;
    currency: CourseCurrency;
    amountPaid: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    latestPaymentId: string | null;
  }): Promise<SubscriptionDto> {
    const doc = await SubscriptionModel.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(input.userId) },
      {
        $set: {
          planCode: input.planCode,
          status: input.status,
          currency: input.currency,
          amountPaid: input.amountPaid,
          currentPeriodStart: input.currentPeriodStart,
          currentPeriodEnd: input.currentPeriodEnd,
          cancelAtPeriodEnd: input.cancelAtPeriodEnd,
          latestPaymentId:
            input.latestPaymentId && isObjectIdString(input.latestPaymentId)
              ? new mongoose.Types.ObjectId(input.latestPaymentId)
              : null,
        },
      },
      { upsert: true, new: true },
    ).lean();
    return this.mapSubscription(doc);
  }

  public async findSubscriptionByUserId(userId: string): Promise<SubscriptionDto | null> {
    if (!isObjectIdString(userId)) return null;
    const doc = await SubscriptionModel.findOne({
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
    return doc ? this.mapSubscription(doc) : null;
  }

  public async updateSubscriptionCancelFlag(
    userId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<SubscriptionDto | null> {
    if (!isObjectIdString(userId)) return null;
    const doc = await SubscriptionModel.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(userId) },
      { $set: { cancelAtPeriodEnd } },
      { new: true },
    ).lean();
    return doc ? this.mapSubscription(doc) : null;
  }

  public async updateSubscriptionStatus(userId: string, status: SubscriptionStatus): Promise<void> {
    if (!isObjectIdString(userId)) return;
    await SubscriptionModel.updateOne(
      { userId: new mongoose.Types.ObjectId(userId) },
      { $set: { status } },
    );
  }

  public async createPayout(input: {
    teacherId: string;
    amount: number;
    currency: CourseCurrency;
    payoutMethodSummary: string;
    payoutReference: string;
    processedBy: string;
    notes: string;
  }): Promise<TeacherPayoutDto> {
    const now = new Date();
    const doc = await PayoutModel.create({
      teacherId: new mongoose.Types.ObjectId(input.teacherId),
      amount: input.amount,
      currency: input.currency,
      status: "paid",
      payoutMethodSummary: input.payoutMethodSummary,
      payoutReference: input.payoutReference,
      processedBy: new mongoose.Types.ObjectId(input.processedBy),
      notes: input.notes,
      paidAt: now,
    });
    const teacher = await this.authRepo.findUserById(input.teacherId);
    return {
      id: doc._id.toString(),
      teacherId: input.teacherId,
      ...(teacher ? { teacherName: teacher.fullName } : {}),
      amount: doc.amount,
      currency: doc.currency,
      status: doc.status,
      payoutMethodSummary: doc.payoutMethodSummary,
      payoutReference: doc.payoutReference,
      processedBy: doc.processedBy.toString(),
      notes: doc.notes,
      paidAt: doc.paidAt ? doc.paidAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  public async listTeacherPayouts(teacherId: string): Promise<TeacherPayoutDto[]> {
    if (!isObjectIdString(teacherId)) return [];
    const docs = await PayoutModel.find({ teacherId: new mongoose.Types.ObjectId(teacherId) })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const teacher = await this.authRepo.findUserById(teacherId);
    return docs.map((doc) => ({
      id: doc._id.toString(),
      teacherId,
      ...(teacher ? { teacherName: teacher.fullName } : {}),
      amount: doc.amount,
      currency: doc.currency,
      status: doc.status,
      payoutMethodSummary: doc.payoutMethodSummary,
      payoutReference: doc.payoutReference,
      processedBy: doc.processedBy.toString(),
      notes: doc.notes,
      paidAt: doc.paidAt ? doc.paidAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
    }));
  }

  public async listAllPayouts(): Promise<TeacherPayoutDto[]> {
    const docs = await PayoutModel.find().sort({ createdAt: -1 }).limit(150).lean();
    return Promise.all(
      docs.map(async (doc) => {
        const teacher = await this.authRepo.findUserById(doc.teacherId.toString());
        return {
          id: doc._id.toString(),
          teacherId: doc.teacherId.toString(),
          ...(teacher ? { teacherName: teacher.fullName } : {}),
          amount: doc.amount,
          currency: doc.currency,
          status: doc.status,
          payoutMethodSummary: doc.payoutMethodSummary,
          payoutReference: doc.payoutReference,
          processedBy: doc.processedBy.toString(),
          notes: doc.notes,
          paidAt: doc.paidAt ? doc.paidAt.toISOString() : null,
          createdAt: doc.createdAt.toISOString(),
        };
      }),
    );
  }

  public async createInstitutionalInquiry(input: {
    organizationName: string;
    contactName: string;
    contactEmail: string;
    seatCount: number;
    notes: string;
  }): Promise<InstitutionalInquiryDto> {
    const doc = await InstitutionalInquiryModel.create({
      ...input,
      status: "new",
    });
    return {
      id: doc._id.toString(),
      organizationName: doc.organizationName,
      contactName: doc.contactName,
      contactEmail: doc.contactEmail,
      seatCount: doc.seatCount,
      notes: doc.notes,
      status: doc.status,
      createdAt: doc.createdAt.toISOString(),
    };
  }

  public async listAllInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]> {
    const docs = await InstitutionalInquiryModel.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      organizationName: doc.organizationName,
      contactName: doc.contactName,
      contactEmail: doc.contactEmail,
      seatCount: doc.seatCount,
      notes: doc.notes,
      status: doc.status,
      adminNotes: doc.adminNotes ?? "",
      createdAt: doc.createdAt.toISOString(),
    }));
  }

  public async updateInstitutionalInquiryStatus(
    id: string,
    status: "new" | "contacted" | "closed",
    adminNotes?: string,
  ): Promise<InstitutionalInquiryDto | null> {
    if (!isObjectIdString(id)) return null;
    const setFields: Record<string, unknown> = { status };
    if (adminNotes !== undefined) {
      setFields.adminNotes = adminNotes;
    }
    const updated = await InstitutionalInquiryModel.findByIdAndUpdate(
      id,
      { $set: setFields },
      { new: true },
    ).lean();
    if (!updated) return null;
    return {
      id: updated._id.toString(),
      organizationName: updated.organizationName,
      contactName: updated.contactName,
      contactEmail: updated.contactEmail,
      seatCount: updated.seatCount,
      notes: updated.notes,
      status: updated.status,
      adminNotes: updated.adminNotes ?? "",
      createdAt: updated.createdAt.toISOString(),
    };
  }
}

export class InMemoryBillingRepository implements IBillingRepository {
  private settings: StoredBillingSettingsRecord = { ...DEFAULT_SETTINGS, updatedAt: new Date() };
  private readonly payments = new Map<string, StoredPaymentRecord>();
  private readonly subscriptions = new Map<string, SubscriptionDto>();
  private readonly payouts: TeacherPayoutDto[] = [];
  private readonly inquiries: InstitutionalInquiryDto[] = [];

  constructor(
    private readonly authRepo: IAuthRepository,
    private readonly courseRepo: ICourseRepository,
  ) {}

  public async getBillingSettings(): Promise<StoredBillingSettingsRecord> {
    return { ...this.settings };
  }

  public async updateBillingSettings(
    input: UpdateBillingSettingsInput,
    _adminId: string,
  ): Promise<StoredBillingSettingsRecord> {
    this.settings = {
      ...input,
      updatedAt: new Date(),
    };
    return { ...this.settings };
  }

  public allocatePaymentId(): string {
    return new mongoose.Types.ObjectId().toString();
  }

  public async createPayment(input: {
    id: string;
    invoiceNumber: string;
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    teacherId: string | null;
    originalAmount?: number;
    grossAmount: number;
    amountSubunits?: number;
    discountAmount?: number;
    couponCode?: string | null;
    platformFeeAmount: number;
    teacherNetAmount: number;
    currency: CourseCurrency;
    provider: string;
    mode?: PaymentGatewayMode;
    providerOrderId: string;
  }): Promise<StoredPaymentRecord> {
    const now = new Date();
    const record: StoredPaymentRecord = {
      id: input.id,
      invoiceNumber: input.invoiceNumber,
      userId: input.userId,
      itemType: input.itemType,
      courseId: input.courseId,
      planCode: input.planCode,
      teacherId: input.teacherId,
      originalAmount: input.originalAmount ?? input.grossAmount,
      grossAmount: input.grossAmount,
      amountSubunits: input.amountSubunits ?? Math.round(input.grossAmount * 100),
      discountAmount: input.discountAmount ?? 0,
      couponCode: input.couponCode ?? null,
      platformFeeAmount: input.platformFeeAmount,
      teacherNetAmount: input.teacherNetAmount,
      currency: input.currency,
      provider: input.provider,
      mode: input.mode ?? (input.provider === "sandbox" ? "sandbox" : "test"),
      providerOrderId: input.providerOrderId,
      providerPaymentId: null,
      paymentMethod: null,
      status: "created",
      failureReason: null,
      refundedAt: null,
      refundReason: null,
      refundedAmount: 0,
      refunds: [],
      cancelledAt: null,
      processedEventIds: [],
      createdAt: now,
      updatedAt: now,
    };
    this.payments.set(record.id, record);
    return { ...record, refunds: [], processedEventIds: [] };
  }

  public async findReusableOpenOrder(input: {
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    currency: CourseCurrency;
    couponCode: string | null;
    grossAmount: number;
    provider: string;
    mode: PaymentGatewayMode;
  }): Promise<StoredPaymentRecord | null> {
    const cutoff = Date.now() - 30 * 60 * 1000;
    const matches = [...this.payments.values()]
      .filter(
        (p) =>
          p.userId === input.userId &&
          p.itemType === input.itemType &&
          p.courseId === input.courseId &&
          p.planCode === input.planCode &&
          p.currency === input.currency &&
          (p.couponCode ?? null) === (input.couponCode ?? null) &&
          p.grossAmount === input.grossAmount &&
          p.provider === input.provider &&
          p.mode === input.mode &&
          p.status === "created" &&
          p.createdAt.getTime() >= cutoff,
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return matches[0]
      ? {
          ...matches[0],
          refunds: [...matches[0].refunds],
          processedEventIds: [...matches[0].processedEventIds],
        }
      : null;
  }

  public async cancelStaleOpenOrders(input: {
    userId: string;
    itemType: "course_purchase" | "subscription";
    courseId: string | null;
    planCode: "pro_monthly" | "pro_annual" | null;
    excludePaymentId?: string;
  }): Promise<void> {
    const now = new Date();
    for (const p of this.payments.values()) {
      if (
        p.userId === input.userId &&
        p.itemType === input.itemType &&
        p.courseId === input.courseId &&
        p.planCode === input.planCode &&
        p.status === "created" &&
        p.id !== input.excludePaymentId
      ) {
        p.status = "cancelled";
        p.cancelledAt = now;
        p.failureReason = "Superseded by newer checkout attempt";
        p.updatedAt = now;
      }
    }
  }

  public async findPaymentById(paymentId: string): Promise<StoredPaymentRecord | null> {
    const p = this.payments.get(paymentId);
    return p ? { ...p, processedEventIds: [...p.processedEventIds] } : null;
  }

  public async findPaymentByProviderOrderId(
    providerOrderId: string,
  ): Promise<StoredPaymentRecord | null> {
    for (const p of this.payments.values()) {
      if (p.providerOrderId === providerOrderId) {
        return { ...p, processedEventIds: [...p.processedEventIds] };
      }
    }
    return null;
  }

  public async findPaymentByProviderPaymentId(
    providerPaymentId: string,
  ): Promise<StoredPaymentRecord | null> {
    for (const p of this.payments.values()) {
      if (p.providerPaymentId === providerPaymentId) {
        return { ...p, processedEventIds: [...p.processedEventIds] };
      }
    }
    return null;
  }

  public async listUserPayments(userId: string): Promise<StoredPaymentRecord[]> {
    return [...this.payments.values()]
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async listTeacherPayments(teacherId: string): Promise<StoredPaymentRecord[]> {
    return [...this.payments.values()]
      .filter((p) => p.teacherId === teacherId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async listAllPayments(): Promise<StoredPaymentRecord[]> {
    return [...this.payments.values()].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  public async hasProcessedEventId(eventId: string): Promise<boolean> {
    for (const p of this.payments.values()) {
      if (p.processedEventIds.includes(eventId)) return true;
    }
    return false;
  }

  public async markPaymentCaptured(input: {
    paymentId: string;
    providerPaymentId: string;
    paymentMethod?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    const existing = this.payments.get(input.paymentId);
    if (!existing) return null;
    existing.status = "captured";
    existing.providerPaymentId = input.providerPaymentId;
    if (input.paymentMethod) existing.paymentMethod = input.paymentMethod;
    existing.failureReason = null;
    existing.updatedAt = new Date();
    if (input.eventId && !existing.processedEventIds.includes(input.eventId)) {
      existing.processedEventIds.push(input.eventId);
    }
    return {
      ...existing,
      refunds: [...existing.refunds],
      processedEventIds: [...existing.processedEventIds],
    };
  }

  public async markPaymentPaid(input: {
    paymentId: string;
    providerPaymentId: string;
    paymentMethod?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    return this.markPaymentCaptured(input);
  }

  public async markPaymentState(input: {
    paymentId: string;
    status: "pending" | "authorized" | "cancelled";
    providerPaymentId?: string | null;
    paymentMethod?: string | null;
    failureReason?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    const existing = this.payments.get(input.paymentId);
    if (!existing) return null;
    existing.status = input.status;
    if (input.providerPaymentId) existing.providerPaymentId = input.providerPaymentId;
    if (input.paymentMethod) existing.paymentMethod = input.paymentMethod;
    if (input.failureReason !== undefined) existing.failureReason = input.failureReason;
    if (input.status === "cancelled") existing.cancelledAt = new Date();
    existing.updatedAt = new Date();
    if (input.eventId && !existing.processedEventIds.includes(input.eventId)) {
      existing.processedEventIds.push(input.eventId);
    }
    return {
      ...existing,
      refunds: [...existing.refunds],
      processedEventIds: [...existing.processedEventIds],
    };
  }

  public async markPaymentFailed(input: {
    paymentId: string;
    failureReason: string;
    providerPaymentId?: string | null;
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    const existing = this.payments.get(input.paymentId);
    if (!existing) return null;
    existing.status = "failed";
    existing.failureReason = input.failureReason;
    if (input.providerPaymentId) existing.providerPaymentId = input.providerPaymentId;
    existing.updatedAt = new Date();
    if (input.eventId && !existing.processedEventIds.includes(input.eventId)) {
      existing.processedEventIds.push(input.eventId);
    }
    return {
      ...existing,
      refunds: [...existing.refunds],
      processedEventIds: [...existing.processedEventIds],
    };
  }

  public async markPaymentRefunded(input: {
    paymentId: string;
    reason: string;
    refundId?: string;
    amount?: number;
    nextStatus?: "refunded" | "partially_refunded";
    refundStatus?: "pending" | "processed" | "failed";
    eventId?: string;
  }): Promise<StoredPaymentRecord | null> {
    const existing = this.payments.get(input.paymentId);
    if (!existing) return null;
    const refundAmount = Number(
      (input.amount ?? existing.grossAmount - existing.refundedAmount).toFixed(2),
    );
    const nextRefundedAmount = Number(
      Math.min(existing.grossAmount, existing.refundedAmount + Math.max(0, refundAmount)).toFixed(
        2,
      ),
    );
    existing.refundedAmount = nextRefundedAmount;
    existing.status =
      input.nextStatus ??
      (nextRefundedAmount >= existing.grossAmount ? "refunded" : "partially_refunded");
    existing.refundedAt = new Date();
    existing.refundReason = input.reason;
    existing.refunds.push({
      refundId: input.refundId ?? `rfnd_${crypto.randomBytes(6).toString("hex")}`,
      amount: Math.max(0, refundAmount),
      reason: input.reason,
      status: input.refundStatus ?? "processed",
      createdAt: new Date(),
    });
    existing.updatedAt = new Date();
    if (input.eventId && !existing.processedEventIds.includes(input.eventId)) {
      existing.processedEventIds.push(input.eventId);
    }
    return {
      ...existing,
      refunds: [...existing.refunds],
      processedEventIds: [...existing.processedEventIds],
    };
  }

  public async enrichPayment(record: StoredPaymentRecord): Promise<PaymentRecordDto> {
    const [course, student] = await Promise.all([
      record.courseId ? this.courseRepo.findCourseById(record.courseId) : Promise.resolve(null),
      this.authRepo.findUserById(record.userId),
    ]);
    return {
      id: record.id,
      invoiceNumber: record.invoiceNumber,
      userId: record.userId,
      ...(student ? { studentName: student.fullName, studentEmail: student.email } : {}),
      itemType: record.itemType,
      courseId: record.courseId,
      ...(course
        ? {
            courseTitle: course.title,
            courseSlug: course.slug,
            courseThumbnailUrl: course.thumbnailStorageKey
              ? COURSE_ENDPOINTS.thumbnail(course.thumbnailStorageKey)
              : null,
          }
        : {}),
      planCode: record.planCode,
      teacherId: record.teacherId,
      originalAmount: record.originalAmount,
      grossAmount: record.grossAmount,
      amountSubunits: record.amountSubunits,
      discountAmount: record.discountAmount ?? 0,
      couponCode: record.couponCode ?? null,
      platformFeeAmount: record.platformFeeAmount,
      teacherNetAmount: record.teacherNetAmount,
      currency: record.currency,
      provider: record.provider,
      mode: record.mode,
      providerOrderId: record.providerOrderId,
      providerPaymentId: record.providerPaymentId,
      paymentMethod: record.paymentMethod,
      status: record.status,
      failureReason: record.failureReason,
      refundedAt: record.refundedAt ? record.refundedAt.toISOString() : null,
      refundReason: record.refundReason,
      refundedAmount: record.refundedAmount,
      refunds: record.refunds.map<PaymentRefundEntryDto>((r) => ({
        refundId: r.refundId,
        amount: r.amount,
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
      cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  public async upsertSubscription(input: {
    userId: string;
    planCode: "pro_monthly" | "pro_annual";
    status: SubscriptionStatus;
    currency: CourseCurrency;
    amountPaid: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    latestPaymentId: string | null;
  }): Promise<SubscriptionDto> {
    const now = new Date().toISOString();
    const existing = this.subscriptions.get(input.userId);
    const dto: SubscriptionDto = {
      id: existing?.id ?? crypto.randomUUID(),
      userId: input.userId,
      planCode: input.planCode,
      status: input.status,
      currency: input.currency,
      amountPaid: input.amountPaid,
      currentPeriodStart: input.currentPeriodStart.toISOString(),
      currentPeriodEnd: input.currentPeriodEnd.toISOString(),
      cancelAtPeriodEnd: input.cancelAtPeriodEnd,
      latestPaymentId: input.latestPaymentId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.subscriptions.set(input.userId, dto);
    return { ...dto };
  }

  public async findSubscriptionByUserId(userId: string): Promise<SubscriptionDto | null> {
    const found = this.subscriptions.get(userId);
    return found ? { ...found } : null;
  }

  public async updateSubscriptionCancelFlag(
    userId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<SubscriptionDto | null> {
    const found = this.subscriptions.get(userId);
    if (!found) return null;
    found.cancelAtPeriodEnd = cancelAtPeriodEnd;
    found.updatedAt = new Date().toISOString();
    return { ...found };
  }

  public async updateSubscriptionStatus(userId: string, status: SubscriptionStatus): Promise<void> {
    const found = this.subscriptions.get(userId);
    if (!found) return;
    found.status = status;
    found.updatedAt = new Date().toISOString();
  }

  public async createPayout(input: {
    teacherId: string;
    amount: number;
    currency: CourseCurrency;
    payoutMethodSummary: string;
    payoutReference: string;
    processedBy: string;
    notes: string;
  }): Promise<TeacherPayoutDto> {
    const teacher = await this.authRepo.findUserById(input.teacherId);
    const now = new Date().toISOString();
    const dto: TeacherPayoutDto = {
      id: crypto.randomUUID(),
      teacherId: input.teacherId,
      ...(teacher ? { teacherName: teacher.fullName } : {}),
      amount: input.amount,
      currency: input.currency,
      status: "paid",
      payoutMethodSummary: input.payoutMethodSummary,
      payoutReference: input.payoutReference,
      processedBy: input.processedBy,
      notes: input.notes,
      paidAt: now,
      createdAt: now,
    };
    this.payouts.unshift(dto);
    return { ...dto };
  }

  public async listTeacherPayouts(teacherId: string): Promise<TeacherPayoutDto[]> {
    return this.payouts.filter((p) => p.teacherId === teacherId);
  }

  public async listAllPayouts(): Promise<TeacherPayoutDto[]> {
    return [...this.payouts];
  }

  public async createInstitutionalInquiry(input: {
    organizationName: string;
    contactName: string;
    contactEmail: string;
    seatCount: number;
    notes: string;
  }): Promise<InstitutionalInquiryDto> {
    const dto: InstitutionalInquiryDto = {
      id: crypto.randomUUID(),
      ...input,
      status: "new",
      createdAt: new Date().toISOString(),
    };
    this.inquiries.unshift(dto);
    return { ...dto };
  }

  public async listAllInstitutionalInquiries(): Promise<InstitutionalInquiryDto[]> {
    return this.inquiries.map((i) => ({ ...i }));
  }

  public async updateInstitutionalInquiryStatus(
    id: string,
    status: "new" | "contacted" | "closed",
    adminNotes?: string,
  ): Promise<InstitutionalInquiryDto | null> {
    const found = this.inquiries.find((i) => i.id === id);
    if (!found) return null;
    found.status = status;
    if (adminNotes !== undefined) {
      found.adminNotes = adminNotes;
    }
    return { ...found };
  }
}
