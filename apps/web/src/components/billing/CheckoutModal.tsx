import { useCallback, useEffect, useState } from "react";
import {
  isPaymentSettledStatus,
  type CheckoutOrderPayloadDto,
  type CourseCurrency,
} from "@skillsphere/shared-types";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  RefreshCw,
  ShieldCheck,
  Tag,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { ApiClientError } from "@/services/apiClient";
import {
  cancelPaymentOrder,
  createCheckoutOrder,
  retryPaymentOrder,
  verifyPaymentCallback,
} from "@/services/billingService";
import { useAuthStore } from "@/store/authStore";
import { resolveMediaSrc } from "@/utils/courseFormat";
import { openRazorpayStandardCheckout } from "@/utils/razorpayCheckout";

export interface CheckoutTarget {
  itemType: "course" | "subscription";
  title: string;
  courseId?: string;
  planCode?: "pro_monthly" | "pro_annual";
  currency: CourseCurrency;
  thumbnailUrl?: string | null;
  retryPaymentId?: string;
}

interface CheckoutModalProps {
  target: CheckoutTarget | null;
  onClose: () => void;
  onSuccess: (payload: { enrolledCourseSlug?: string | null; isSubscription?: boolean }) => void;
}

function currencySymbol(currency: CourseCurrency): string {
  return currency === "USD" ? "$" : "₹";
}

export function CheckoutModal({ target, onClose, onSuccess }: CheckoutModalProps) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [order, setOrder] = useState<CheckoutOrderPayloadDto | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const initOrder = useCallback(
    async (code?: string) => {
      if (!target) return;
      setIsLoadingOrder(true);
      setError(null);
      setPendingNotice(null);
      setStatusMessage(null);
      try {
        const created =
          target.retryPaymentId && !code
            ? await retryPaymentOrder(target.retryPaymentId)
            : await createCheckoutOrder({
                itemType: target.itemType,
                ...(target.courseId ? { courseId: target.courseId } : {}),
                ...(target.planCode ? { planCode: target.planCode } : {}),
                currency: target.currency,
                ...(code?.trim() ? { couponCode: code.trim().toUpperCase() } : {}),
              });
        setOrder(created);
        setAppliedCoupon(created.payment.couponCode ?? null);
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Could not initialize checkout.");
      } finally {
        setIsLoadingOrder(false);
      }
    },
    [target],
  );

  useEffect(() => {
    if (!target) {
      setOrder(null);
      setCouponCode("");
      setAppliedCoupon(null);
      setError(null);
      setPendingNotice(null);
      setStatusMessage(null);
      return;
    }
    void initOrder();
  }, [target, initOrder]);

  const handleRazorpayCheckout = async () => {
    if (!order || !order.razorpay || !target) return;
    setError(null);
    setPendingNotice(null);
    setStatusMessage(null);
    setIsVerifying(true);
    try {
      const outcome = await openRazorpayStandardCheckout(order.razorpay);
      if (outcome.status === "dismissed") {
        await cancelPaymentOrder(order.payment.id, "Checkout dismissed by student").catch(
          () => undefined,
        );
        setError("Checkout was cancelled before payment completed. You can retry anytime.");
        return;
      }

      if (outcome.status === "failed") {
        setError(outcome.reason || "Payment failed. Please retry or try another payment method.");
        return;
      }

      const verified = await verifyPaymentCallback({
        orderId: order.payment.id,
        providerOrderId: outcome.payload.razorpay_order_id,
        providerPaymentId: outcome.payload.razorpay_payment_id,
        providerSignature: outcome.payload.razorpay_signature,
        simulateFailure: false,
        failureReason: "",
      });

      if (verified.payment.status === "failed") {
        setError(verified.payment.failureReason ?? "Payment declined. No access granted.");
        return;
      }

      if (verified.payment.status === "pending" || verified.payment.status === "authorized") {
        setPendingNotice(
          `Payment is currently ${verified.payment.status}. Your access unlocks automatically once Razorpay captures the transaction via webhook.`,
        );
        return;
      }

      if (!isPaymentSettledStatus(verified.payment.status)) {
        setError("Payment has not been captured yet.");
        return;
      }

      if (verified.subscription && user) {
        setUser({ ...user, subscriptionTier: "pro" });
      }
      setStatusMessage("Payment verified! Unlocking access...");
      onSuccess({
        enrolledCourseSlug: verified.enrolledCourseSlug ?? null,
        isSubscription: target.itemType === "subscription",
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Payment verification failed.",
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSandboxCallback = async (simulateFailure: boolean) => {
    if (!order || !target) return;
    setError(null);
    setPendingNotice(null);
    setStatusMessage(null);
    setIsVerifying(true);
    try {
      const result = await verifyPaymentCallback({
        orderId: order.payment.id,
        providerOrderId: order.payment.providerOrderId,
        providerPaymentId: order.sandboxPaymentId ?? `pay_sbx_${order.payment.id.slice(-8)}`,
        providerSignature: order.sandboxSignature ?? "sandbox_sig",
        simulateFailure,
        failureReason: simulateFailure ? "Simulated card/UPI decline in sandbox" : "",
      });

      if (result.payment.status === "failed") {
        setError(result.payment.failureReason ?? "Payment declined. No charges applied.");
        return;
      }

      if (result.subscription && user) {
        setUser({ ...user, subscriptionTier: "pro" });
      }
      setStatusMessage("Payment verified! Unlocking access...");
      onSuccess({
        enrolledCourseSlug: result.enrolledCourseSlug ?? null,
        isSubscription: target.itemType === "subscription",
      });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Payment verification failed.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleRetryCheckout = async () => {
    if (!order) {
      await initOrder();
      return;
    }
    setIsLoadingOrder(true);
    setError(null);
    setPendingNotice(null);
    try {
      const retried = await retryPaymentOrder(order.payment.id);
      setOrder(retried);
      setAppliedCoupon(retried.payment.couponCode ?? null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not retry checkout order.");
    } finally {
      setIsLoadingOrder(false);
    }
  };

  const displayThumbnail = resolveMediaSrc(
    target?.thumbnailUrl ?? order?.payment.courseThumbnailUrl ?? null,
  );
  const symbol = order
    ? currencySymbol(order.payment.currency)
    : currencySymbol(target?.currency ?? "INR");
  const isRazorpay = order?.provider === "razorpay" && Boolean(order.razorpay);
  const modeLabel =
    order?.provider === "razorpay"
      ? order.mode === "live"
        ? "RAZORPAY LIVE"
        : "RAZORPAY TEST MODE"
      : `${order?.provider?.toUpperCase() ?? "SANDBOX"} MODE`;

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={target ? `Checkout · ${target.title}` : "Checkout"}
      description={
        isRazorpay
          ? "Secure server-verified checkout powered by Razorpay (UPI, Cards, Net Banking & Wallets)."
          : "Server-verified pricing with Sandbox payment simulation (zero real charges)."
      }
    >
      <div className="space-y-4">
        {target ? (
          <div className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3">
            {displayThumbnail ? (
              <img
                src={displayThumbnail}
                alt={target.title}
                className="h-14 w-20 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-text-main">{target.title}</p>
              <p className="text-xs text-text-secondary">
                {target.itemType === "course" ? "Course Enrollment" : "Learner Pro Subscription"}
              </p>
            </div>
            {order ? <Badge tone="violet">{modeLabel}</Badge> : null}
          </div>
        ) : null}

        {isLoadingOrder ? (
          <p className="text-sm text-text-secondary">Preparing server-verified checkout order...</p>
        ) : order ? (
          <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4 text-sm">
            <div className="flex items-center justify-between text-xs text-text-secondary">
              <span>Original Price</span>
              <span>
                {symbol}
                {order.payment.originalAmount ?? order.payment.grossAmount} {order.payment.currency}
              </span>
            </div>

            {order.payment.discountAmount && order.payment.discountAmount > 0 ? (
              <div className="flex items-center justify-between text-xs font-semibold text-teal-700 dark:text-teal-400">
                <span>
                  Discount {order.payment.couponCode ? `(${order.payment.couponCode})` : ""}
                </span>
                <span>
                  -{symbol}
                  {order.payment.discountAmount} {order.payment.currency}
                </span>
              </div>
            ) : null}

            <div className="flex items-baseline justify-between border-t border-border-subtle pt-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Final Payable
              </span>
              <span className="text-2xl font-extrabold text-text-main">
                {symbol}
                {order.payment.grossAmount} {order.payment.currency}
              </span>
            </div>

            <p className="text-xs text-text-secondary">
              Invoice: <strong className="text-text-main">{order.payment.invoiceNumber}</strong> •
              Order Ref:{" "}
              <span className="font-mono text-[11px]">{order.payment.providerOrderId}</span>
            </p>

            {isRazorpay ? (
              <p className="text-[11px] text-text-secondary">
                Accepted methods (per Razorpay account): UPI, Debit/Credit Cards, Net Banking,
                Wallets.
              </p>
            ) : null}

            <div className="flex items-center gap-2 text-xs text-teal-700 dark:text-teal-400">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Amount computed on server; verified via HMAC-SHA256 signature &amp; gateway capture.
              </span>
            </div>

            {!statusMessage && !pendingNotice ? (
              <div className="flex items-end gap-2 border-t border-border-subtle pt-3">
                <div className="flex-1">
                  <Input
                    label="Promo / Coupon Code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="e.g. LAUNCH100"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    isLoadingOrder || !couponCode.trim() || appliedCoupon === couponCode.trim()
                  }
                  onClick={() => void initOrder(couponCode)}
                >
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  Apply
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
          >
            {statusMessage}
          </div>
        ) : null}

        {pendingNotice ? (
          <div
            role="status"
            className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <div className="flex items-start gap-2 font-medium">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{pendingNotice}</span>
            </div>
            <div className="flex justify-end">
              <LinkButton to="/billing" variant="outline" size="sm" onClick={onClose}>
                Check Payment Status
              </LinkButton>
            </div>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoadingOrder}
                onClick={() => void handleRetryCheckout()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Payment
              </Button>
            </div>
          </div>
        ) : null}

        {order && !statusMessage && !pendingNotice ? (
          isRazorpay ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-text-secondary">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                256-bit TLS Encrypted Checkout
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isVerifying}
                  onClick={() => void handleRazorpayCheckout()}
                >
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  {isVerifying ? "Processing..." : "Proceed to Payment"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isVerifying}
                onClick={() => void handleSandboxCallback(true)}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Simulate Failed Payment
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isVerifying}
                onClick={() => void handleSandboxCallback(false)}
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                {isVerifying ? "Verifying..." : "Approve Sandbox Payment"}
              </Button>
            </div>
          )
        ) : statusMessage ? (
          <div className="flex justify-end">
            <Button type="button" variant="primary" size="sm" onClick={onClose}>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Done
            </Button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
