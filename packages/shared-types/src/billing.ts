import type { CourseCurrency } from "./course.js";

export type BillingPlanCode = "free" | "pro_monthly" | "pro_annual" | "institutional";

export type PaymentOrderType = "course_purchase" | "subscription" | "institutional_inquiry";

export type PaymentStatus = "created" | "pending" | "paid" | "failed" | "refunded";

export type SubscriptionStatus = "active" | "past_due" | "cancelled" | "expired";

export type TeacherPayoutStatus = "pending" | "processing" | "paid" | "failed";

export interface BillingPlanTierSummaryDto {
  code: BillingPlanCode;
  name: string;
  audience: string;
  priceInr: number | null;
  effectiveMonthlyInr: number | null;
  priceUsd: number | null;
  billingInterval: "none" | "month" | "year" | "custom";
  features: string[];
}

export interface BillingPlanConfigDto {
  proMonthlyInr: number;
  proAnnualInr: number;
  proMonthlyUsd: number;
  proAnnualUsd: number;
  platformCommissionPercent: number;
  plans: BillingPlanTierSummaryDto[];
  updatedAt: string;
}

export interface PaymentRecordDto {
  id: string;
  invoiceNumber: string;
  userId: string;
  itemType: "course_purchase" | "subscription";
  courseId: string | null;
  courseTitle?: string;
  courseSlug?: string;
  planCode: "pro_monthly" | "pro_annual" | null;
  teacherId: string | null;
  grossAmount: number;
  discountAmount?: number;
  couponCode?: string | null;
  platformFeeAmount: number;
  teacherNetAmount: number;
  currency: CourseCurrency;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  status: PaymentStatus;
  failureReason: string | null;
  refundedAt: string | null;
  refundReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutOrderPayloadDto {
  payment: PaymentRecordDto;
  provider: string;
  sandboxPaymentId?: string;
  sandboxSignature?: string;
}

export interface SubscriptionDto {
  id: string;
  userId: string;
  planCode: "pro_monthly" | "pro_annual";
  status: SubscriptionStatus;
  currency: CourseCurrency;
  amountPaid: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  latestPaymentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDto {
  invoiceNumber: string;
  issuedAt: string;
  buyerName: string;
  buyerEmail: string;
  itemDescription: string;
  itemType: "course_purchase" | "subscription";
  currency: CourseCurrency;
  grossAmount: number;
  discountAmount?: number;
  couponCode?: string | null;
  platformFeeAmount: number;
  teacherNetAmount: number;
  status: PaymentStatus;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
}

export interface TeacherEarningEntryDto {
  courseId: string;
  courseTitle: string;
  grossRevenue: number;
  platformFees: number;
  netEarnings: number;
  paidOrdersCount: number;
  refundedOrdersCount: number;
  currency: CourseCurrency;
}

export interface TeacherPayoutDto {
  id: string;
  teacherId: string;
  teacherName?: string;
  amount: number;
  currency: CourseCurrency;
  status: TeacherPayoutStatus;
  payoutMethodSummary: string;
  payoutReference: string;
  processedBy: string;
  notes: string;
  paidAt: string | null;
  createdAt: string;
}

export interface MonthlyEarningsPointDto {
  month: string;
  grossRevenue: number;
  netEarnings: number;
  paidOrdersCount: number;
}

export interface TeacherEarningsSummaryDto {
  currency: CourseCurrency;
  totalGrossRevenue: number;
  totalPlatformFees: number;
  totalNetEarnings: number;
  totalPaidOut: number;
  availableBalance: number;
  commissionPercent: number;
  courseBreakdown: TeacherEarningEntryDto[];
  monthlyEarnings?: MonthlyEarningsPointDto[];
  payouts: TeacherPayoutDto[];
}

export interface InstitutionalInquiryDto {
  id: string;
  organizationName: string;
  contactName: string;
  contactEmail: string;
  seatCount: number;
  notes: string;
  status: "new" | "contacted" | "closed";
  adminNotes?: string;
  createdAt: string;
}
