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
    id: "educator-studio",
    name: "Educator Studio",
    audience: "Verified Teachers & Creators",
    badge: "80% Revenue Share",
    monthlyPriceInr: 0,
    annualMonthlyPriceInr: 0,
    description:
      "Publish free or paid courses and host scheduled live classes with zero monthly subscription fee—you retain 80% of paid course revenue after a 20% platform commission.",
    ctaLabel: "Apply to Teach",
    ctaTo: "/teach",
    features: [
      "Use one unified account for learning & teaching",
      "Publish unlimited free and paid courses after admin approval",
      "Schedule open or enrolled-only live classes",
      "Generate draft multiple-choice quizzes with AI assistance",
      "Live earnings dashboard, commission split & payout tracking",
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

export const PRICING_COMPARISON_ROWS = [
  {
    capability: "Free published courses",
    starter: "Included",
    pro: "Included",
    educator: "Publish unlimited",
    institution: "Included + Cohort Tracks",
  },
  {
    capability: "Paid courses & revenue split",
    starter: "Pay per course",
    pro: "Pay per course",
    educator: "80% teacher / 20% platform",
    institution: "Custom seat quote",
  },
  {
    capability: "AI Tutor, Roadmaps & Insights",
    starter: "10 req/day (120/mo)",
    pro: "60 req/day (1,200/mo)",
    educator: "AI Quiz Draft Studio",
    institution: "Pro quota per seat",
  },
  {
    capability: "Verified completion certificates",
    starter: "Included on completion",
    pro: "Included on completion",
    educator: "Auto-issued to learners",
    institution: "Public verification IDs",
  },
] as const;
