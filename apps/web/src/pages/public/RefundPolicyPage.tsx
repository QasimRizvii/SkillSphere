import { LegalDocumentLayout, type LegalSection } from "@/components/legal/LegalDocumentLayout";
import { LinkButton } from "@/components/ui/Button";

const REFUND_SECTIONS: readonly LegalSection[] = [
  {
    id: "subscriptions",
    heading: "1. Learner Pro Subscription Cancellations",
    paragraphs: [
      "Learners can toggle auto-renewal cancellation at any time from the Billing & Invoices dashboard (`/billing`). Canceling auto-renewal keeps Pro AI quotas active through the end of the current billing period.",
    ],
  },
  {
    id: "course-refunds",
    heading: "2. Paid Course Refund Eligibility",
    paragraphs: [
      "Eligible course purchase refunds requested before substantial completion are processed by platform administrators and automatically reflected in the auditable payment ledger.",
    ],
    bullets: [
      "When a paid course order is refunded, the corresponding course enrollment is automatically revoked.",
      "When a Learner Pro subscription payment is refunded, the account reverts immediately from Pro back to Free tier quotas.",
      "Teacher net earnings linked to refunded orders are transparently adjusted in the teacher payout ledger before settlement.",
    ],
  },
  {
    id: "invoices",
    heading: "3. Invoices & Sandbox Testing Notice",
    paragraphs: [
      "Every completed order generates a downloadable invoice number visible under `/billing`. While running in sandbox verification mode, no real money is debited from cards or UPI accounts.",
    ],
  },
];

export function RefundPolicyPage() {
  return (
    <LegalDocumentLayout
      title="Refund & Cancellation Policy"
      description="SkillSphere AI's transparent cancellation and refund policy for Learner Pro subscriptions and paid courses."
      eyebrow="Commercial Terms"
      headline="Refund & Cancellation Policy"
      summary="Predictable rules for subscription renewals, course refunds, and automated ledger reconciliation."
      sections={REFUND_SECTIONS}
      footerCta={
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-6">
          <div>
            <h2 className="text-sm font-bold text-text-main">Manage your subscription</h2>
            <p className="mt-1 text-xs text-text-secondary">
              View invoices or update renewal settings in your Billing console.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/billing" variant="primary" size="sm">
              Open Billing & Invoices
            </LinkButton>
            <LinkButton to="/pricing" variant="outline" size="sm">
              Compare Plans
            </LinkButton>
          </div>
        </div>
      }
    />
  );
}
