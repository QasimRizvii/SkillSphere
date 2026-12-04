import { LegalDocumentLayout, type LegalSection } from "@/components/legal/LegalDocumentLayout";

const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    id: "eligibility",
    heading: "1. Accounts & Unified Role Governance",
    paragraphs: [
      "SkillSphere AI accounts start with learner access by default. Teacher authoring and publication capabilities are granted only after an authenticated, email-verified user submits a teacher application and receives explicit administrator approval.",
      "You are responsible for keeping your password confidential and maintaining accurate profile information. Administrator moderation privileges remain strictly isolated from public accounts.",
    ],
  },
  {
    id: "acceptable-use",
    heading: "2. Acceptable Use & Platform Integrity",
    paragraphs: [
      "Users may not attempt unauthorized access to private lesson media, bypass payment or enrollment gates, scrape course content in bulk, or manipulate AI tutor prompts or quiz assessments.",
    ],
    bullets: [
      "Server-authoritative enrollment, quiz grading, and certificate issuance govern all completion records.",
      "Abuse, harassment in live sessions or course discussions, or spam reports may lead to content hiding or account suspension.",
    ],
  },
  {
    id: "billing-subscriptions",
    heading: "3. Paid Courses, Learner Pro & Pricing Integrity",
    paragraphs: [
      "Course pricing and Learner Pro subscription plans (targeting ₹99/month billed annually or ₹149/month monthly, or USD equivalents) are calculated strictly server-side at checkout time.",
      "Access to paid courses or Pro AI quotas begins only once payment settlement is verified cryptographically by our payment service or webhook processor.",
    ],
  },
  {
    id: "changes",
    heading: "4. Service Availability & Updates",
    paragraphs: [
      "We strive to keep web, API, and AI learning services continuously available, while reserving the right to suspend or moderate policy-violating courses cleanly without impacting existing verified completion certificates.",
    ],
  },
];

export function TermsPage() {
  return (
    <LegalDocumentLayout
      title="Terms of Service"
      description="Read SkillSphere AI's Terms of Service covering account eligibility, teacher governance, acceptable use, and server-verified billing."
      eyebrow="Legal & Governance"
      headline="Terms of Service"
      summary="Clear rules governing learner accounts, educator publishing, AI tools, and platform safety on SkillSphere AI."
      sections={TERMS_SECTIONS}
    />
  );
}
