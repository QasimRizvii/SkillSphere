import type {
  ApiResponse,
  BillingPlanConfigDto,
  CheckoutOrderPayloadDto,
  InstitutionalInquiryDto,
  InvoiceDto,
  PaymentRecordDto,
  PublicBillingGatewayConfigDto,
  SubscriptionDto,
  TeacherEarningsSummaryDto,
  TeacherPayoutDto,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const BILLING_ENDPOINTS = {
  config: `${API_V1_PREFIX}/billing/config`,
  plans: `${API_V1_PREFIX}/billing/plans`,
  institutionalInquiries: `${API_V1_PREFIX}/billing/institutional-inquiries`,
  checkout: `${API_V1_PREFIX}/payments/checkout`,
  verify: `${API_V1_PREFIX}/payments/verify`,
  cancelPayment: (paymentId: string) => `${API_V1_PREFIX}/payments/${paymentId}/cancel`,
  retryPayment: (paymentId: string) => `${API_V1_PREFIX}/payments/${paymentId}/retry`,
  myPayments: `${API_V1_PREFIX}/payments/me`,
  paymentInvoice: (paymentId: string) => `${API_V1_PREFIX}/payments/me/${paymentId}/invoice`,
  mySubscription: `${API_V1_PREFIX}/subscriptions/me`,
  cancelSubscription: `${API_V1_PREFIX}/subscriptions/me/cancel`,
  webhookPayments: `${API_V1_PREFIX}/webhooks/payments`,
  webhookRazorpay: `${API_V1_PREFIX}/webhooks/razorpay`,
  teacherEarnings: `${API_V1_PREFIX}/teacher/earnings`,
  adminSettings: `${API_V1_PREFIX}/admin/billing/settings`,
  adminPayments: `${API_V1_PREFIX}/admin/payments`,
  adminRefundPayment: (paymentId: string) => `${API_V1_PREFIX}/admin/payments/${paymentId}/refund`,
  adminPayouts: `${API_V1_PREFIX}/admin/payouts`,
} as const;

export type BillingGatewayConfigApiResponse = ApiResponse<{
  gateway: PublicBillingGatewayConfigDto;
}>;
export type BillingPlansApiResponse = ApiResponse<{ config: BillingPlanConfigDto }>;
export type InstitutionalInquiryApiResponse = ApiResponse<{ inquiry: InstitutionalInquiryDto }>;
export type CheckoutOrderApiResponse = ApiResponse<CheckoutOrderPayloadDto>;
export type VerifyPaymentApiResponse = ApiResponse<{
  payment: PaymentRecordDto;
  subscription?: SubscriptionDto | null;
  enrolledCourseSlug?: string | null;
}>;
export type MyPaymentsApiResponse = ApiResponse<{ payments: PaymentRecordDto[] }>;
export type PaymentInvoiceApiResponse = ApiResponse<{ invoice: InvoiceDto }>;
export type MySubscriptionApiResponse = ApiResponse<{
  subscription: SubscriptionDto | null;
  tier: "free" | "pro";
}>;
export type TeacherEarningsApiResponse = ApiResponse<{ earnings: TeacherEarningsSummaryDto }>;
export type AdminPaymentsApiResponse = ApiResponse<{ payments: PaymentRecordDto[] }>;
export type AdminPayoutsApiResponse = ApiResponse<{ payouts: TeacherPayoutDto[] }>;
export type AdminPayoutCreateApiResponse = ApiResponse<{ payout: TeacherPayoutDto }>;
