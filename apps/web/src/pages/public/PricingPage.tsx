import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import type { BillingPlanConfigDto } from "@skillsphere/shared-types";
import { Check, Sparkles } from "lucide-react";
import { CheckoutModal, type CheckoutTarget } from "@/components/billing/CheckoutModal";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PRICING_COMPARISON_ROWS, PRICING_TIERS } from "@/data/pricing";
import { ApiClientError } from "@/services/apiClient";
import { getBillingPlans, submitInstitutionalInquiry } from "@/services/billingService";
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";
import { cn } from "@/utils/cn";

type BillingCycle = "monthly" | "annual";

export function PricingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const cms = usePlatformStore((state) => state.cms);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("annual");
  const [liveConfig, setLiveConfig] = useState<BillingPlanConfigDto | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(
    () => searchParams.get("inquiry") === "institutional",
  );
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState(() => user?.fullName ?? "");
  const [contactEmail, setContactEmail] = useState(() => user?.email ?? "");
  const [seatCount, setSeatCount] = useState("50");
  const [inquiryNotes, setInquiryNotes] = useState("");
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  const [inquiryBusy, setInquiryBusy] = useState(false);

  useEffect(() => {
    getBillingPlans()
      .then(setLiveConfig)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (searchParams.get("inquiry") === "institutional") {
      setInquiryOpen(true);
    }
  }, [searchParams]);

  const proMonthlyPrice = liveConfig?.proMonthlyInr ?? 149;
  const proAnnualMonthlyPrice = liveConfig ? Math.round(liveConfig.proAnnualInr / 12) : 99;
  const annualSavingsPct =
    proMonthlyPrice > 0
      ? Math.max(0, Math.round((1 - proAnnualMonthlyPrice / proMonthlyPrice) * 100))
      : 34;

  const handleInstitutionalSubmit = async () => {
    setInquiryError(null);
    setInquiryStatus(null);
    if (orgName.trim().length < 2) {
      setInquiryError("Please enter your organization or institution name.");
      return;
    }
    if (contactName.trim().length < 2) {
      setInquiryError("Please enter a contact person name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setInquiryError("Please enter a valid contact email address.");
      return;
    }
    setInquiryBusy(true);
    try {
      await submitInstitutionalInquiry({
        organizationName: orgName.trim(),
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        seatCount: Math.max(5, Number(seatCount) || 50),
        notes: inquiryNotes.trim(),
      });
      setInquiryStatus(
        "Inquiry received! Our team will respond with a tailored institutional quote.",
      );
      setOrgName("");
      setContactEmail("");
      setSeatCount("50");
      setInquiryNotes("");
    } catch (err) {
      setInquiryError(err instanceof ApiClientError ? err.message : "Could not submit inquiry.");
    } finally {
      setInquiryBusy(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Pricing & Plans"
        description={`Explore transparent SkillSphere pricing—free community courses, ₹${proAnnualMonthlyPrice}–₹${proMonthlyPrice}/month Learner Pro AI subscription, zero-fee Educator Studio, and institutional options.`}
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            align="center"
            eyebrow="Transparent Pricing"
            eyebrowTone="violet"
            title="Start free. Upgrade only for what accelerates your growth."
            description={`Enroll in free community courses at ₹0, unlock expanded Learner Pro AI capacity from ₹${proAnnualMonthlyPrice}–${proMonthlyPrice}/month, or teach globally with zero monthly educator fee.`}
          />

          <div className="mt-8 flex justify-center">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-bg p-1"
              role="group"
              aria-label="Billing cycle toggle"
            >
              <button
                type="button"
                aria-pressed={billingCycle === "monthly"}
                onClick={() => setBillingCycle("monthly")}
                className={cn(
                  "rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm",
                  billingCycle === "monthly"
                    ? "bg-surface-card text-text-main shadow-xs"
                    : "text-text-secondary hover:text-text-main",
                )}
              >
                Monthly (₹{proMonthlyPrice})
              </button>
              <button
                type="button"
                aria-pressed={billingCycle === "annual"}
                onClick={() => setBillingCycle("annual")}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm",
                  billingCycle === "annual"
                    ? "bg-brand-primary text-white shadow-xs"
                    : "text-text-secondary hover:text-text-main",
                )}
              >
                Annual (₹{proAnnualMonthlyPrice}/mo)
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px]",
                    billingCycle === "annual"
                      ? "bg-white/20 text-white"
                      : "bg-brand-accent/15 text-teal-700",
                  )}
                >
                  Save {annualSavingsPct}%
                </span>
              </button>
            </div>
          </div>

          <div className="mt-8 space-y-3">
            {cms?.pricingNote ? (
              <p className="text-center text-sm font-medium text-text-secondary">
                {cms.pricingNote}
              </p>
            ) : null}
            <DemoNoticeBanner message="Sandbox Checkout Mode — Server-verified pricing, Pro subscription upgrades, and downloadable invoices run end-to-end with zero real-money charges until live gateway activation." />
          </div>
        </Container>
      </section>

      <section className="py-14 sm:py-20">
        <Container>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {PRICING_TIERS.map((tier) => {
              const activePrice =
                tier.id === "learner-pro"
                  ? billingCycle === "annual"
                    ? proAnnualMonthlyPrice
                    : proMonthlyPrice
                  : billingCycle === "annual"
                    ? tier.annualMonthlyPriceInr
                    : tier.monthlyPriceInr;

              return (
                <Card
                  key={tier.id}
                  className={cn(
                    "flex h-full flex-col",
                    tier.highlighted && "border-brand-primary ring-2 ring-brand-primary/15",
                  )}
                >
                  <CardContent className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                        {tier.audience}
                      </span>
                      {tier.badge ? (
                        <Badge
                          tone={tier.highlighted ? "violet" : "teal"}
                          className="shrink-0 whitespace-nowrap"
                        >
                          {tier.highlighted ? (
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                          ) : null}
                          {tier.badge}
                        </Badge>
                      ) : null}
                    </div>

                    <h2 className="mt-3 text-xl font-bold text-text-main">{tier.name}</h2>

                    <div className="mt-4 flex flex-wrap items-baseline gap-1.5">
                      {activePrice === null ? (
                        <span className="text-3xl font-extrabold text-text-main">Custom</span>
                      ) : activePrice === 0 ? (
                        <>
                          <span className="text-3xl font-extrabold text-text-main">₹0</span>
                          <span className="text-xs text-text-secondary">
                            {tier.id === "educator-studio"
                              ? "/ monthly platform fee"
                              : "free forever"}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-3xl font-extrabold text-text-main">
                            ₹{activePrice}
                          </span>
                          <span className="text-xs text-text-secondary">
                            / month {billingCycle === "annual" ? "(annual target)" : "(monthly)"}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-text-secondary">
                      {tier.description}
                    </p>

                    <ul className="mt-6 flex-1 space-y-2.5 border-t border-border-subtle pt-5 text-sm text-text-secondary">
                      {tier.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 pt-2">
                      {tier.id === "learner-pro" ? (
                        user ? (
                          <Button
                            type="button"
                            variant="primary"
                            className="w-full"
                            onClick={() =>
                              setCheckoutTarget({
                                itemType: "subscription",
                                title:
                                  billingCycle === "annual"
                                    ? `Learner Pro Annual (₹${liveConfig?.proAnnualInr ?? 1188}/yr)`
                                    : `Learner Pro Monthly (₹${proMonthlyPrice}/mo)`,
                                planCode: billingCycle === "annual" ? "pro_annual" : "pro_monthly",
                                currency: "INR",
                              })
                            }
                          >
                            {user.subscriptionTier === "pro"
                              ? "Pro Plan Active · Renew"
                              : "Upgrade to Pro"}
                          </Button>
                        ) : (
                          <LinkButton
                            to="/login"
                            state={{ from: location }}
                            variant="primary"
                            className="w-full"
                          >
                            Sign In to Upgrade Pro
                          </LinkButton>
                        )
                      ) : tier.id === "institutional" ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full"
                          onClick={() => {
                            setInquiryError(null);
                            setInquiryStatus(null);
                            setInquiryOpen(true);
                          }}
                        >
                          Request Institutional Plan
                        </Button>
                      ) : (
                        <LinkButton
                          to={tier.ctaTo}
                          variant={tier.highlighted ? "primary" : "outline"}
                          className="w-full"
                        >
                          {tier.ctaLabel}
                        </LinkButton>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Comparison Table */}
          <div className="mt-16 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-xs">
            <div className="border-b border-border-subtle px-6 py-5">
              <h2 className="text-lg font-bold text-text-main">Plan Capability Comparison</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Side-by-side breakdown of free Starter access, Learner Pro (₹99/mo billed annually
                or ₹149/mo monthly), Educator Studio, and Institutional options.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">
                      Capability
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Starter
                    </th>
                    <th scope="col" className="px-6 py-3.5 text-brand-primary">
                      Learner Pro
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Educator Studio
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Institutions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {PRICING_COMPARISON_ROWS.map((row) => (
                    <tr key={row.capability}>
                      <th scope="row" className="px-6 py-4 font-medium text-text-main">
                        {row.capability}
                      </th>
                      <td className="px-6 py-4 text-text-secondary">{row.starter}</td>
                      <td className="px-6 py-4 font-medium text-brand-primary">{row.pro}</td>
                      <td className="px-6 py-4 text-text-secondary">{row.educator}</td>
                      <td className="px-6 py-4 text-text-secondary">{row.institution}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Container>
      </section>

      <CheckoutModal
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onSuccess={() => {
          setCheckoutTarget(null);
          navigate("/billing");
        }}
      />

      <Modal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title="Institutional Plan Inquiry"
        description="Request bulk learner seats and dedicated cohort tracking."
      >
        <div className="space-y-3">
          {inquiryStatus ? (
            <p
              role="status"
              className="rounded-xl bg-teal-50 p-3 text-xs text-teal-900 dark:bg-teal-950/40 dark:text-teal-200"
            >
              {inquiryStatus}
            </p>
          ) : null}
          {inquiryError ? (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300"
            >
              {inquiryError}
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Organization Name"
              placeholder="Deccan Engineering College"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
            <Input
              label="Contact Name"
              placeholder="Prof. Meera Nair"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Contact Email"
              type="email"
              placeholder="dean@college.edu"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
            <Input
              label="Seat Count"
              type="number"
              min={5}
              value={seatCount}
              onChange={(e) => setSeatCount(e.target.value)}
            />
          </div>
          <Textarea
            label="Notes (optional)"
            rows={3}
            value={inquiryNotes}
            onChange={(e) => setInquiryNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setInquiryOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={inquiryBusy}
              onClick={() => void handleInstitutionalSubmit()}
            >
              {inquiryBusy ? "Submitting..." : "Submit Inquiry"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
