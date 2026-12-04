import { LegalDocumentLayout, type LegalSection } from "@/components/legal/LegalDocumentLayout";

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    id: "data-collected",
    heading: "1. Data We Collect",
    paragraphs: [
      "We collect account identity details (name, email, hashed password), learning progress, quiz attempts, issued certificates, course reviews, and verified payment ledger metadata required to operate SkillSphere AI.",
    ],
    bullets: [
      "Passwords are hashed with Argon2id and never stored in plaintext.",
      "Refresh session tokens are stored strictly as HMAC-SHA256 hashes inside HTTP-only cookies.",
      "Private teacher verification documents are stored outside public web directories and accessible only to the applicant and authorized administrators.",
    ],
  },
  {
    id: "ai-privacy",
    heading: "2. AI Tutor & Learning Engine Privacy",
    paragraphs: [
      "Your personal email addresses, passwords, private payment identifiers, and unauthorized paid curriculum are never transmitted to external AI model providers.",
      "Learner prompts submitted to the AI Tutor, Roadmap Generator, Topic Explainer, and Quiz Assistant are sanitized and scope-limited strictly to courses you are authorized to study.",
    ],
  },
  {
    id: "payment-security",
    heading: "3. Payment & Financial Security",
    paragraphs: [
      "SkillSphere AI never stores raw credit card numbers, CVVs, or UPI PINs. Payment transactions are processed through gateway order creation, callback signature verification, and idempotent HMAC-SHA256 webhooks.",
    ],
  },
  {
    id: "retention-rights",
    heading: "4. Public Certificates & Data Requests",
    paragraphs: [
      "Public certificate verification endpoints display only recipient display name, course title, instructor name, and issuance number—never exposing private emails or internal account IDs.",
      "You may review active login sessions, revoke devices anytime from your profile, or contact support for account inquiries.",
    ],
  },
];

export function PrivacyPage() {
  return (
    <LegalDocumentLayout
      title="Privacy Policy"
      description="Understand how SkillSphere AI protects learner records, isolates AI prompts, and handles encrypted sessions and payment metadata."
      eyebrow="Privacy & Data Protection"
      headline="Privacy Policy"
      summary="Privacy-by-design safeguards for learners, educators, AI interactions, and financial records."
      sections={PRIVACY_SECTIONS}
    />
  );
}
