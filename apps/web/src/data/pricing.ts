import type { PricingTier } from "@/types/app";

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "free-starter",
    name: "Starter",
    audience: "Individual Learners",
    badge: "Free Forever",
    monthlyPriceInr: 0,
    annualMonthlyPriceInr: 0,
    description:
      "Enroll in free published courses right away, track server-saved progress, earn certificates on completed free courses, and use up to 10 daily AI study requests.",
    ctaLabel: "Browse Free Courses",
    ctaTo: "/courses?price=free",
    features: [
      "Enroll in all free published courses",
      "Up to 10 AI Tutor / Roadmap / Explainer requests per day",
      "Server-tracked lesson progress & graded quizzes",
      "Open live classes & course Q&A discussions",
      "Verifiable certificates on completed free courses",
    ],
  },
  {
    id: "learner-pro",
    name: "Learner Pro",
    audience: "Dedicated Skill Builders",
    badge: "Most Popular",
    monthlyPriceInr: 149,
    annualMonthlyPriceInr: 99,
    description:
      "Unlock higher daily and monthly AI capacity across the syllabus-grounded AI Tutor, multi-step Learning Roadmaps, Topic Explainer levels, and Skill-Gap Insights.",
    ctaLabel: "Upgrade to Pro",
    ctaTo: "/pricing",
    highlighted: true,
    features: [
      "Everything in Starter",
      "60 daily & 1,200 monthly AI study requests",
      "Adaptive Beginner / Intermediate / Advanced topic explanations",
      "Full AI skill-gap insights & course recommendations",
      "Server-verified sandbox upgrade & billing invoices",
    ],
  },
  {
    id: "institutional",
    name: "Institutions & Teams",
    audience: "Universities, Bootcamps & Enterprises",
    badge: "Custom Quote",
    monthlyPriceInr: null,
    annualMonthlyPriceInr: null,
    description:
      "Equip student cohorts or engineering teams with bulk Learner Pro AI seats, faculty-authored courses, and publicly verifiable certificates.",
    ctaLabel: "Request Institutional Plan",
    ctaTo: "/institutional",
    features: [
      "Bulk seat quoting submitted directly to our billing desk",
      "Verified educator rosters with quality moderation",
      "Higher Learner Pro AI tutor & roadmap quotas for teams",
      "Live cohort scheduling and real-time messaging",
      "Separated administrative governance & audit trails",
    ],
  },
];
