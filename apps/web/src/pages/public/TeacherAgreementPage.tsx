import { LegalDocumentLayout, type LegalSection } from "@/components/legal/LegalDocumentLayout";
import { LinkButton } from "@/components/ui/Button";

const TEACHER_AGREEMENT_SECTIONS: readonly LegalSection[] = [
  {
    id: "zero-fee-studio",
    heading: "1. Zero-Subscription Educator Studio & Verification",
    paragraphs: [
      "Approved instructors access course authoring, quiz builders, AI lesson-quiz drafting, and live class scheduling with zero upfront monthly studio fee.",
      "Only verified accounts approved through the administrator teacher review workflow may submit courses for publication.",
    ],
  },
  {
    id: "revenue-share",
    heading: "2. 80 / 20 Revenue Share & Payout Ledger",
    paragraphs: [
      "By default, educators retain 80% of net paid course revenue while SkillSphere AI retains a 20% platform commission covering hosting, payment processing overhead, and infrastructure.",
    ],
    bullets: [
      "Gross revenue, platform fees, net teacher share, refunded deductions, and available balance are visible live inside the Teacher Dashboard.",
      "Payouts cannot exceed verified available earnings after any refunded transactions.",
    ],
  },
  {
    id: "quality-and-ip",
    heading: "3. Content Quality & Intellectual Property Ownership",
    paragraphs: [
      "Instructors retain ownership of original courses, slides, resources, and video lessons uploaded to SkillSphere AI, while granting SkillSphere AI a license to deliver them to enrolled learners and authorized free previews.",
      "Every new course passes moderator review before public listing to ensure accurate curriculum descriptions and safe learning material.",
    ],
  },
];

export function TeacherAgreementPage() {
  return (
    <LegalDocumentLayout
      title="Instructor Agreement & Revenue Share"
      description="Read SkillSphere AI's Teacher Agreement covering zero upfront fees, 80/20 revenue sharing, payout rules, and content ownership."
      eyebrow="Educator Terms"
      headline="Instructor Terms & Revenue Share Policy"
      summary="Fair 80/20 revenue economics, clear intellectual property rights, and transparent review guidelines for verified educators."
      sections={TEACHER_AGREEMENT_SECTIONS}
      footerCta={
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-6">
          <div>
            <h2 className="text-sm font-bold text-text-main">Ready to teach on SkillSphere AI?</h2>
            <p className="mt-1 text-xs text-text-secondary">
              Explore the Teacher Guide or submit your educator application today.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/teach" variant="primary" size="sm">
              For Teachers Overview
            </LinkButton>
            <LinkButton to="/teach/apply" variant="outline" size="sm">
              Apply as Educator
            </LinkButton>
          </div>
        </div>
      }
    />
  );
}
