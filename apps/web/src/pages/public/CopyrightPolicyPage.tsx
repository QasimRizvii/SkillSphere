import { LegalDocumentLayout, type LegalSection } from "@/components/legal/LegalDocumentLayout";
import { LinkButton } from "@/components/ui/Button";

const COPYRIGHT_SECTIONS: readonly LegalSection[] = [
  {
    id: "respect-ip",
    heading: "1. Respecting Intellectual Property",
    paragraphs: [
      "Instructors may publish only content they created themselves or possess explicit legal authorization to distribute on SkillSphere AI.",
      "Uploading pirated textbooks, third-party paid courses, or unauthorized trademarked material violates platform policy and results in immediate course suspension.",
    ],
  },
  {
    id: "in-app-reporting",
    heading: "2. Course & Community Content Reporting",
    paragraphs: [
      "Any visitor or learner can flag a published course directly from its course detail page or flag inappropriate course discussions, reviews, or messages from within the app.",
    ],
    bullets: [
      "Reports are routed directly to the administrator moderation queue with full audit logging.",
      "Administrators may suspend infringing courses or hide offending posts pending verification.",
    ],
  },
  {
    id: "takedown-notices",
    heading: "3. Submitting a Formal DMCA / Copyright Notice",
    paragraphs: [
      "Copyright holders or authorized agents may submit formal takedown notices identifying the copyrighted work, the specific course URL or resource on SkillSphere AI, and contact verification via our Contact & Partnerships desk.",
    ],
  },
];

export function CopyrightPolicyPage() {
  return (
    <LegalDocumentLayout
      title="Copyright & DMCA Policy"
      description="Learn how SkillSphere AI protects intellectual property through in-app content reporting and DMCA takedown workflows."
      eyebrow="Intellectual Property"
      headline="Copyright & DMCA / Content Reporting Policy"
      summary="How rights holders, learners, and educators report infringing material and protect original work."
      sections={COPYRIGHT_SECTIONS}
      footerCta={
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-6">
          <div>
            <h2 className="text-sm font-bold text-text-main">
              Report infringing or unsafe content
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Use the in-app Report Content button on any course page or write directly to our team.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/contact" variant="primary" size="sm">
              Submit Notice via Contact
            </LinkButton>
            <LinkButton to="/courses" variant="outline" size="sm">
              Return to Catalog
            </LinkButton>
          </div>
        </div>
      }
    />
  );
}
