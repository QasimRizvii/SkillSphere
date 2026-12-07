import { useCallback, useEffect, useState } from "react";
import type { CheckoutOrderPayloadDto, CourseCurrency } from "@skillsphere/shared-types";
import { CheckCircle2, CreditCard, ShieldCheck, Tag, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { ApiClientError } from "@/services/apiClient";
import { createCheckoutOrder, verifyPaymentCallback } from "@/services/billingService";
import { useAuthStore } from "@/store/authStore";

export interface CheckoutTarget {
  itemType: "course" | "subscription";
  title: string;
  courseId?: string;
  planCode?: "pro_monthly" | "pro_annual";
  currency: CourseCurrency;
}

interface CheckoutModalProps {
  target: CheckoutTarget | null;
  onClose: () => void;
  onSuccess: (payload: { enrolledCourseSlug?: string | null; isSubscription?: boolean }) => void;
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
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const initOrder = useCallback(
    async (code?: string) => {
      if (!target) return;
      setIsLoadingOrder(true);
      setError(null);
      setStatusMessage(null);
      try {
        const created = await createCheckoutOrder({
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
      setStatusMessage(null);
      return;
    }
    void initOrder();
  }, [target, initOrder]);

  const handleSandboxCallback = async (simulateFailure: boolean) => {
    if (!order || !target) return;
    setError(null);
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

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={target ? `Checkout · ${target.title}` : "Checkout"}
      description="Server-verified pricing with Sandbox payment simulation (zero real charges)."
    >
      <div className="space-y-4">
        {isLoadingOrder ? (
          <p className="text-sm text-text-secondary">Preparing server-verified checkout order...</p>
        ) : order ? (
          <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Order Total
              </span>
              <Badge tone="violet">{order.provider.toUpperCase()} MODE</Badge>
            </div>
            <p className="text-2xl font-extrabold text-text-main">
              {order.payment.currency === "INR" ? "₹" : "$"}
              {order.payment.grossAmount} {order.payment.currency}
            </p>
            {order.payment.discountAmount && order.payment.discountAmount > 0 ? (
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                Coupon {order.payment.couponCode} applied: saved{" "}
                {order.payment.currency === "INR" ? "₹" : "$"}
                {order.payment.discountAmount}
              </p>
            ) : null}
            <p className="text-xs text-text-secondary">
              Invoice: <strong className="text-text-main">{order.payment.invoiceNumber}</strong> •
              Gateway Ref: {order.payment.providerOrderId}
            </p>
            <div className="flex items-center gap-2 text-xs text-teal-700 dark:text-teal-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Amount computed server-side; verified via HMAC-SHA256 signature.</span>
            </div>
            {!statusMessage ? (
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
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900"
          >
            {statusMessage}
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        {order && !statusMessage ? (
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
