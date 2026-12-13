import { useCallback, useEffect, useState } from "react";
import {
  isPaymentRefundableStatus,
  isPaymentSettledStatus,
  type InvoiceDto,
  type PaymentRecordDto,
  type SubscriptionDto,
} from "@skillsphere/shared-types";
import { CreditCard, FileText, Printer, RefreshCw, Sparkles } from "lucide-react";
import { CheckoutModal, type CheckoutTarget } from "@/components/billing/CheckoutModal";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import {
  getMySubscription,
  getPaymentInvoice,
  listMyPayments,
  setSubscriptionCancelAtPeriodEnd,
} from "@/services/billingService";
import { useAuthStore } from "@/store/authStore";
import { formatDateOnly } from "@/utils/dateTime";

const PAYMENT_TONE: Record<PaymentRecordDto["status"], "teal" | "blue" | "amber" | "neutral"> = {
  captured: "teal",
  paid: "teal",
  created: "blue",
  pending: "blue",
  authorized: "blue",
  failed: "amber",
  cancelled: "amber",
  partially_refunded: "amber",
  refunded: "neutral",
};

const PAYMENT_LABEL: Record<PaymentRecordDto["status"], string> = {
  captured: "Captured",
  paid: "Paid",
  created: "Created",
  pending: "Pending",
  authorized: "Authorized",
  failed: "Failed",
  cancelled: "Cancelled",
  partially_refunded: "Partially Refunded",
  refunded: "Refunded",
};

export function BillingPage() {
  const user = useAuthStore((s) => s.user);
  const [tier, setTier] = useState<"free" | "pro">("free");
  const [subscription, setSubscription] = useState<SubscriptionDto | null>(null);
  const [payments, setPayments] = useState<PaymentRecordDto[]>([]);
  const [invoice, setInvoice] = useState<InvoiceDto | null>(null);
  const [retryTarget, setRetryTarget] = useState<CheckoutTarget | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busySub, setBusySub] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBilling = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [subData, paymentList] = await Promise.all([getMySubscription(), listMyPayments()]);
      setTier(subData.tier);
      setSubscription(subData.subscription);
      setPayments(paymentList);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load billing details.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  const handleToggleCancel = async () => {
    if (!subscription) return;
    setBusySub(true);
    setError(null);
    setNotice(null);
    try {
      const next = await setSubscriptionCancelAtPeriodEnd(!subscription.cancelAtPeriodEnd);
      setSubscription(next);
      setNotice(
        next.cancelAtPeriodEnd
          ? "Auto-renewal disabled. Pro access continues until your current period ends."
          : "Auto-renewal resumed.",
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not update subscription preference.",
      );
    } finally {
      setBusySub(false);
    }
  };

  const handleViewInvoice = async (paymentId: string) => {
    setError(null);
    try {
      setInvoice(await getPaymentInvoice(paymentId));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to load invoice.");
    }
  };

  return (
    <>
      <PageMeta
        title="Billing & Subscriptions"
        description="Manage your SkillSphere Pro subscription, payment history, and downloadable invoices."
      />

      <section className="border-b border-border-subtle bg-surface-card py-10">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Billing & Plan"
            eyebrowTone="violet"
            title="Subscriptions & Invoices"
            description="Inspect active Learner Pro status, manage renewal preferences, and open receipts for course purchases."
            action={
              <LinkButton to="/pricing" variant="outline" size="sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                View Plans
              </LinkButton>
            }
          />
        </Container>
      </section>

      <section className="py-8 sm:py-10">
        <Container className="space-y-6">
          {notice ? (
            <div
              role="status"
              className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
            >
              {notice}
            </div>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <span>{error}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadBilling()}>
                Retry
              </Button>
            </div>
          ) : null}

          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  <h2 className="text-base font-bold text-text-main">Current Plan</h2>
                  <Badge tone={tier === "pro" ? "teal" : "neutral"}>{tier.toUpperCase()}</Badge>
                </div>
                {subscription ? (
                  <p className="text-xs text-text-secondary">
                    Plan: <strong>{subscription.planCode.replace("_", " ")}</strong> • Status:{" "}
                    <strong>{subscription.status}</strong> • Period ends:{" "}
                    {formatDateOnly(subscription.currentPeriodEnd, {
                      timeZone: user?.timezone,
                      language: user?.preferredLanguage,
                    })}
                    {subscription.cancelAtPeriodEnd ? " (Cancels at period end)" : ""}
                  </p>
                ) : (
                  <p className="text-xs text-text-secondary">
                    You are currently on the Free tier (10 daily AI tutor requests). Upgrade on the
                    Pricing page anytime.
                  </p>
                )}
              </div>

              {subscription && subscription.status === "active" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busySub}
                  onClick={() => void handleToggleCancel()}
                >
                  {subscription.cancelAtPeriodEnd ? "Resume Auto-Renewal" : "Cancel at Period End"}
                </Button>
              ) : (
                <LinkButton to="/pricing" variant="primary" size="sm">
                  Upgrade to Pro
                </LinkButton>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <h2 className="text-base font-bold text-text-main">Payment History</h2>
              {isLoading ? (
                <p className="text-sm text-text-secondary">Loading payment ledger...</p>
              ) : payments.length === 0 ? (
                <p className="text-sm text-text-secondary">
                  No transactions yet. Purchased courses and Pro subscriptions appear here.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                  {payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-text-main">
                            {payment.itemType === "course_purchase"
                              ? (payment.courseTitle ?? "Course Purchase")
                              : payment.planCode === "pro_annual"
                                ? "Learner Pro Annual"
                                : "Learner Pro Monthly"}
                          </strong>
                          <Badge tone={PAYMENT_TONE[payment.status]}>
                            {PAYMENT_LABEL[payment.status]}
                          </Badge>
                          {payment.provider === "razorpay" ? (
                            <Badge tone="neutral">
                              Razorpay {payment.mode === "live" ? "Live" : "Test"}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-text-secondary">
                          {payment.invoiceNumber} •{" "}
                          {formatDateOnly(payment.createdAt, {
                            timeZone: user?.timezone,
                            language: user?.preferredLanguage,
                          })}{" "}
                          • {payment.currency} {payment.grossAmount}
                          {payment.paymentMethod
                            ? ` • via ${payment.paymentMethod.toUpperCase()}`
                            : ""}
                        </p>
                        {payment.providerOrderId ? (
                          <p className="mt-0.5 text-[11px] text-text-secondary">
                            Order: <span className="font-mono">{payment.providerOrderId}</span>
                            {payment.providerPaymentId
                              ? ` • Payment: ${payment.providerPaymentId}`
                              : ""}
                          </p>
                        ) : null}
                        {payment.failureReason ? (
                          <p className="mt-0.5 text-[11px] text-red-600 dark:text-red-400">
                            {payment.failureReason}
                          </p>
                        ) : null}
                        {payment.refundedAmount && payment.refundedAmount > 0 ? (
                          <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                            Refunded: {payment.currency} {payment.refundedAmount}
                            {payment.refundReason ? ` (${payment.refundReason})` : ""}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isPaymentSettledStatus(payment.status) ||
                        payment.status === "partially_refunded" ||
                        payment.status === "refunded" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleViewInvoice(payment.id)}
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            View Invoice
                          </Button>
                        ) : null}
                        {!isPaymentSettledStatus(payment.status) &&
                        !isPaymentRefundableStatus(payment.status) &&
                        payment.status !== "refunded" ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setRetryTarget({
                                itemType:
                                  payment.itemType === "course_purchase"
                                    ? "course"
                                    : "subscription",
                                title:
                                  payment.courseTitle ??
                                  (payment.planCode === "pro_annual"
                                    ? "Learner Pro Annual"
                                    : "Learner Pro Monthly"),
                                ...(payment.courseId ? { courseId: payment.courseId } : {}),
                                ...(payment.planCode ? { planCode: payment.planCode } : {}),
                                currency: payment.currency,
                                thumbnailUrl: payment.courseThumbnailUrl ?? null,
                                retryPaymentId: payment.id,
                              })
                            }
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            Retry Payment
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </Container>
      </section>

      <CheckoutModal
        target={retryTarget}
        onClose={() => setRetryTarget(null)}
        onSuccess={() => {
          setRetryTarget(null);
          setNotice("Payment confirmed and access unlocked.");
          void loadBilling();
        }}
      />

      <Modal
        open={Boolean(invoice)}
        onClose={() => setInvoice(null)}
        title={invoice ? `Invoice · ${invoice.invoiceNumber}` : "Invoice"}
      >
        {invoice ? (
          <div className="space-y-4 text-xs">
            <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-text-secondary">Billed To</span>
                <strong className="break-all text-right text-text-main">
                  {invoice.buyerName} ({invoice.buyerEmail})
                </strong>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-text-secondary">Item</span>
                <strong className="text-right text-text-main">{invoice.itemDescription}</strong>
              </div>
              {invoice.issuedAt ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-text-secondary">Issued</span>
                  <strong className="text-text-main">
                    {formatDateOnly(invoice.issuedAt, {
                      timeZone: user?.timezone,
                      language: user?.preferredLanguage,
                    })}
                  </strong>
                </div>
              ) : null}
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-text-secondary">Total</span>
                <strong className="text-text-main">
                  {invoice.currency} {invoice.grossAmount}
                </strong>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-text-secondary">Status / Provider</span>
                <strong className="text-text-main">
                  {invoice.status.toUpperCase()} ({invoice.provider})
                </strong>
              </div>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print Receipt
              </Button>
              <Button variant="primary" size="sm" onClick={() => setInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
