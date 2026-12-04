import type { FaqItem } from "@/types/app";

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    category: "General",
    question: "What is SkillSphere AI?",
    answer:
      "SkillSphere AI is an AI-powered learning and teaching platform combining self-paced courses, scheduled live instructor classes, server-validated quizzes, publicly verifiable certificates, and a syllabus-grounded AI study engine.",
  },
  {
    id: "faq-2",
    category: "General",
    question: "Which SkillSphere AI features are active right now vs. sandbox mode?",
    answer:
      "Account registration, email verification, teacher onboarding & admin approval, course authoring & moderation, free enrollment, course player progress, graded quizzes, public certificate verification, AI Hub (with external LLM or built-in deterministic fallback), live classes, and real-time messaging are all implemented. Payment checkout operates in safe Sandbox Mode with HMAC-signed verification and zero live money charges until platform owner activation.",
  },
  {
    id: "faq-3",
    category: "Learners",
    question: "Can I start learning on SkillSphere AI for free?",
    answer:
      "Yes. You can create an account at ₹0, enroll immediately in any free published course, use up to 10 daily AI study requests, attend open live classes, and earn verifiable completion certificates.",
  },
  {
    id: "faq-4",
    category: "Learners",
    question: "How do quizzes and completion certificates work?",
    answer:
      "Quiz answers are graded strictly on the backend without exposing answer keys early. After submitting, you receive instant per-question feedback and explanations. Completing 100% of lessons and passing all required quizzes automatically generates a unique certificate number verifiable publicly at /verify.",
  },
  {
    id: "faq-5",
    category: "AI Learning",
    question: "How do the AI Personal Tutor, Learning Roadmaps, and Topic Explainer help me study?",
    answer:
      "The AI Tutor answers conceptual or debugging questions grounded in the lessons you are studying and cites relevant sections. Personalized Roadmaps convert your target role, skill level, and weekly hours into concrete study steps, while the Topic Explainer breaks concepts down at Beginner, Intermediate, or Advanced depth.",
  },
  {
    id: "faq-6",
    category: "Teachers & Institutions",
    question: "Can one account both learn and teach on SkillSphere AI?",
    answer:
      "Yes. Every user starts with learner access and can apply from /teach/apply using the same account. Verified credentials undergo isolated administrator review before educator course authoring and live class scheduling unlock—leaving your learner enrollments untouched.",
  },
  {
    id: "faq-7",
    category: "Teachers & Institutions",
    question: "Are administrative permissions isolated from learners and teachers?",
    answer:
      "Yes. Teacher approvals, course publication moderation, community reports, refunds, and payout settlements are restricted exclusively to dedicated administrator roles with full audit logs.",
  },
  {
    id: "faq-8",
    category: "Pricing",
    question: "Do teachers pay a monthly subscription fee to host courses?",
    answer:
      "No. Approved educators publish free and paid courses with zero recurring studio fee. Paid course orders follow an 80/20 revenue split—80% net teacher earnings and 20% platform commission—visible anytime inside your Teacher Dashboard.",
  },
];
