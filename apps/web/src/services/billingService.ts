import type {
  AdminPaymentsApiResponse,
  AdminPayoutCreateApiResponse,
  AdminPayoutsApiResponse,
  BillingGatewayConfigApiResponse,
  BillingPlansApiResponse,
  CheckoutOrderApiResponse,
  InstitutionalInquiryApiResponse,
  MyPaymentsApiResponse,
  MySubscriptionApiResponse,
  PaymentInvoiceApiResponse,
  TeacherEarningsApiResponse,
  VerifyPaymentApiResponse,
} from "@skillsphere/api-contracts";
import type {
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
import type {
  CreateCheckoutOrderInput,
  CreateTeacherPayoutInput,
  InstitutionalInquiryInput,
  UpdateBillingSettingsInput,
  VerifyPaymentCallbackInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

export async function getBillingGatewayConfig(): Promise<PublicBillingGatewayConfigDto> {
  const response = await apiClient.get<BillingGatewayConfigApiResponse>("/billing/config");
  if (!response.data.data?.gateway) {
    throw new Error("Payment gateway config response was empty");
  }
  return response.data.data.gateway;
}

export async function getBillingPlans(): Promise<BillingPlanConfigDto> {
  const response = await apiClient.get<BillingPlansApiResponse>("/billing/plans");
  if (!response.data.data?.config) {
    throw new Error("Billing plans response was empty");
  }
  return response.data.data.config;
}

export async function submitInstitutionalInquiry(
  input: InstitutionalInquiryInput,
): Promise<InstitutionalInquiryDto> {
  const response = await apiClient.post<InstitutionalInquiryApiResponse>(
    "/billing/institutional-inquiries",
    input,
  );
  if (!response.data.data?.inquiry) {
    throw new Error("Institutional inquiry response was empty");
  }
  return response.data.data.inquiry;
}

export async function createCheckoutOrder(
  input: CreateCheckoutOrderInput,
): Promise<CheckoutOrderPayloadDto> {
  const response = await apiClient.post<CheckoutOrderApiResponse>("/payments/checkout", input);
  if (!response.data.data) {
    throw new Error("Checkout order response was empty");
  }
  return response.data.data;
}

export async function verifyPaymentCallback(input: VerifyPaymentCallbackInput): Promise<{
  payment: PaymentRecordDto;
  subscription?: SubscriptionDto | null;
  enrolledCourseSlug?: string | null;
}> {
  const response = await apiClient.post<VerifyPaymentApiResponse>("/payments/verify", input);
  if (!response.data.data) {
    throw new Error("Payment verification response was empty");
  }
  return response.data.data;
}

export async function cancelPaymentOrder(
  paymentId: string,
  reason?: string,
): Promise<PaymentRecordDto> {
  const response = await apiClient.post<{
    success: boolean;
    message: string;
    data: { payment: PaymentRecordDto } | null;
  }>(`/payments/${paymentId}/cancel`, { ...(reason ? { reason } : {}) });
  if (!response.data.data?.payment) {
    throw new Error("Cancel payment response was empty");
  }
  return response.data.data.payment;
}

export async function retryPaymentOrder(paymentId: string): Promise<CheckoutOrderPayloadDto> {
  const response = await apiClient.post<CheckoutOrderApiResponse>(`/payments/${paymentId}/retry`);
  if (!response.data.data) {
    throw new Error("Retry payment response was empty");
  }
  return response.data.data;
}

export async function listMyPayments(): Promise<PaymentRecordDto[]> {
  const response = await apiClient.get<MyPaymentsApiResponse>("/payments/me");
  return response.data.data?.payments ?? [];
}

export async function getPaymentInvoice(paymentId: string): Promise<InvoiceDto> {
  const response = await apiClient.get<PaymentInvoiceApiResponse>(
    `/payments/me/${paymentId}/invoice`,
  );
  if (!response.data.data?.invoice) {
    throw new Error("Invoice response was empty");
  }
  return response.data.data.invoice;
}

export async function getMySubscription(): Promise<{
  subscription: SubscriptionDto | null;
  tier: "free" | "pro";
}> {
  const response = await apiClient.get<MySubscriptionApiResponse>("/subscriptions/me");
  return response.data.data ?? { subscription: null, tier: "free" };
}

export async function setSubscriptionCancelAtPeriodEnd(
  cancelAtPeriodEnd: boolean,
): Promise<SubscriptionDto> {
  const response = await apiClient.post<{
    success: boolean;
    message: string;
    data: { subscription: SubscriptionDto } | null;
  }>("/subscriptions/me/cancel", { cancelAtPeriodEnd });
  if (!response.data.data?.subscription) {
    throw new Error("Subscription update failed");
  }
  return response.data.data.subscription;
}

export async function getTeacherEarnings(): Promise<TeacherEarningsSummaryDto> {
  const response = await apiClient.get<TeacherEarningsApiResponse>("/teacher/earnings");
  if (!response.data.data?.earnings) {
    throw new Error("Teacher earnings response was empty");
  }
  return response.data.data.earnings;
}

export async function updateAdminBillingSettings(
  input: UpdateBillingSettingsInput,
): Promise<BillingPlanConfigDto> {
  const response = await apiClient.patch<BillingPlansApiResponse>("/admin/billing/settings", input);
  if (!response.data.data?.config) {
    throw new Error("Billing settings update response was empty");
  }
  return response.data.data.config;
}

export async function listAdminPayments(): Promise<PaymentRecordDto[]> {
  const response = await apiClient.get<AdminPaymentsApiResponse>("/admin/payments");
  return response.data.data?.payments ?? [];
}

export async function refundAdminPayment(
  paymentId: string,
  reason: string,
  amount?: number,
): Promise<PaymentRecordDto> {
  const response = await apiClient.post<{
    success: boolean;
    message: string;
    data: { payment: PaymentRecordDto } | null;
  }>(`/admin/payments/${paymentId}/refund`, {
    reason,
    ...(typeof amount === "number" && amount > 0 ? { amount } : {}),
  });
  if (!response.data.data?.payment) {
    throw new Error("Refund response was empty");
  }
  return response.data.data.payment;
}

export async function listAdminPayouts(): Promise<TeacherPayoutDto[]> {
  const response = await apiClient.get<AdminPayoutsApiResponse>("/admin/payouts");
  return response.data.data?.payouts ?? [];
}

export async function createAdminPayout(
  input: CreateTeacherPayoutInput,
): Promise<TeacherPayoutDto> {
  const response = await apiClient.post<AdminPayoutCreateApiResponse>("/admin/payouts", input);
  if (!response.data.data?.payout) {
    throw new Error("Payout response was empty");
  }
  return response.data.data.payout;
}
