import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, CreditCard, RefreshCw, XCircle } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { CheckoutModal, type CheckoutTarget } from "@/components/billing/CheckoutModal";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { ApiClientError } from "@/services/apiClient";
import { listMyPayments } from "@/services/billingService";

interface PaymentResultPageProps {
  outcome: "success" | "failure";
}

export function PaymentResultPage({ outcome }: PaymentResultPageProps) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const invoiceNumber = searchParams.get("invoice");
  const courseSlug = searchParams.get("courseSlug");
  const reason = searchParams.get("reason");
  const paymentId = searchParams.get("paymentId");

  const [retryTarget, setRetryTarget] = useState<CheckoutTarget | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [loadingRetry, setLoadingRetry] = useState(false);

  const handlePrepareRetry = async () => {
    if (!paymentId) {
      navigate("/billing");
      return;
    }
    setLoadingRetry(true);
    setRetryError(null);
    try {
      const list = await listMyPayments();
      const target = list.find((p) => p.id === paymentId);
      if (!target) {
        navigate("/billing");
        return;
      }
      setRetryTarget({
        itemType: target.itemType === "course_purchase" ? "course" : "subscription",
        title:
          target.courseTitle ??
          (target.planCode === "pro_annual" ? "Learner Pro Annual" : "Learner Pro Monthly"),
        ...(target.courseId ? { courseId: target.courseId } : {}),
        ...(target.planCode ? { planCode: target.planCode } : {}),
        currency: target.currency,
        thumbnailUrl: target.courseThumbnailUrl ?? null,
        retryPaymentId: target.id,
      });
    } catch (err) {
      setRetryError(err instanceof ApiClientError ? err.message : "Could not load payment record.");
    } finally {
      setLoadingRetry(false);
    }
  };

  return (
    <>
      <PageMeta
        title={outcome === "success" ? "Payment Confirmed" : "Payment Unsuccessful"}
        description={
          outcome === "success"
            ? "Your SkillSphere AI payment is verified and course access is unlocked."
            : "Your payment did not complete. Retry safely from SkillSphere billing."
        }
      />
      <section className="py-12 sm:py-16">
        <Container className="max-w-xl">
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              {outcome === "success" ? (
                <CheckCircle2
                  className="mx-auto h-12 w-12 text-teal-600 dark:text-teal-400"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="mx-auto h-12 w-12 text-red-600 dark:text-red-400"
                  aria-hidden="true"
                />
              )}

              <h1 className="text-2xl font-extrabold text-text-main">
                {outcome === "success" ? "Payment Verified" : "Payment Did Not Complete"}
              </h1>

              <p className="text-sm text-text-secondary">
                {outcome === "success"
                  ? "Thank you! Your order has been verified and your learning access is now active."
                  : reason || "No access was granted and no successful capture was recorded."}
              </p>

              {invoiceNumber ? (
                <p className="text-xs text-text-secondary">
                  Invoice Reference: <strong className="text-text-main">{invoiceNumber}</strong>
                </p>
              ) : null}

              {retryError ? (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {retryError}
                </p>
              ) : null}

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {outcome === "success" && courseSlug ? (
                  <LinkButton to={`/learn/${courseSlug}`} variant="primary" size="sm">
                    Start Learning
                  </LinkButton>
                ) : null}
                {outcome === "failure" ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={loadingRetry}
                    onClick={() => void handlePrepareRetry()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {loadingRetry ? "Preparing..." : "Retry Payment"}
                  </Button>
                ) : null}
                <LinkButton
                  to="/billing"
                  variant={outcome === "success" && !courseSlug ? "primary" : "outline"}
                  size="sm"
                >
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  Billing &amp; Receipts
                </LinkButton>
                <Link
                  to="/courses"
                  className="inline-flex items-center text-xs font-semibold text-brand-primary hover:underline"
                >
                  Browse Courses
                </Link>
              </div>
            </CardContent>
          </Card>
        </Container>
      </section>

      <CheckoutModal
        target={retryTarget}
        onClose={() => setRetryTarget(null)}
        onSuccess={({ enrolledCourseSlug }) => {
          setRetryTarget(null);
          navigate(enrolledCourseSlug ? `/learn/${enrolledCourseSlug}` : "/billing");
        }}
      />
    </>
  );
}
