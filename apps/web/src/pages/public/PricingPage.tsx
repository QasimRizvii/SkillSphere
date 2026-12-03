import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PRICING_COMPARISON_ROWS, PRICING_TIERS } from "@/data/pricing";
import { cn } from "@/utils/cn";

type BillingCycle = "monthly" | "annual";

export function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("annual");

  return (
    <>
      <PageMeta
        title="Pricing & Freemium Model"
        description="Explore SkillSphere AI's proposed freemium pricing model—free community courses, ₹99–149/month Learner Pro AI subscription target, zero-subscription Educator Studio, and institutional options."
      />

      <section className="border-b border-border-subtle bg-surface-card py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h1"
            align="center"
            eyebrow="Demo & Proposed Freemium Pricing"
            eyebrowTone="violet"
            title="Start free. Upgrade only for what accelerates your growth."
            description="Access free community courses at ₹0, or explore our proposed ₹99–149/month Learner Pro AI plan—with zero upfront subscription fees for approved teachers."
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
                Monthly (₹149)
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
                Annual (₹99/mo)
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px]",
                    billingCycle === "annual"
                      ? "bg-white/20 text-white"
                      : "bg-brand-accent/15 text-teal-700",
                  )}
                >
                  Save 34%
                </span>
              </button>
            </div>
          </div>

          <div className="mt-8">
            <DemoNoticeBanner message="Demo / Proposed Pricing (M1): All figures (including the proposed ₹99–149/month Learner Pro tier) illustrate our planned freemium model. No checkout, billing, or payment processing is active in M1." />
          </div>
        </Container>
      </section>

      <section className="py-14 sm:py-20">
        <Container>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {PRICING_TIERS.map((tier) => {
              const activePrice =
                billingCycle === "annual" ? tier.annualMonthlyPriceInr : tier.monthlyPriceInr;

              return (
                <Card
                  key={tier.id}
                  className={cn(
                    "flex h-full flex-col",
                    tier.highlighted && "border-brand-primary ring-2 ring-brand-primary/15",
                  )}
                >
                  <CardContent className="flex flex-1 flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                        {tier.audience}
                      </span>
                      {tier.badge ? (
                        <Badge tone={tier.highlighted ? "violet" : "teal"}>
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
                          <span className="text-xs text-text-secondary">proposed free tier</span>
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
                      <LinkButton
                        to={tier.ctaTo}
                        variant={tier.highlighted ? "primary" : "outline"}
                        className="w-full"
                      >
                        {tier.ctaLabel}
                      </LinkButton>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Comparison Table */}
          <div className="mt-16 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-xs">
            <div className="border-b border-border-subtle px-6 py-5">
              <h2 className="text-lg font-bold text-text-main">
                Proposed Plan Capability Comparison (Demo)
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                Side-by-side preview of how SkillSphere AI balances free access with the proposed
                ₹99–149/month Learner Pro subscription and educator capabilities.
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
    </>
  );
}
