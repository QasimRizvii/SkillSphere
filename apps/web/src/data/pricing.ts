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
      "Start learning immediately with access to free community courses, foundational roadmaps, and progress tracking.",
    ctaLabel: "Browse Free Courses",
    ctaTo: "/courses?price=free",
    features: [
      "Access all free recorded courses globally",
      "Starter AI learning roadmap preview",
      "Basic lesson progress & milestone tracking",
      "Community reviews & public course previews",
      "Upgrade anytime to paid courses or live classes",
    ],
  },
  {
    id: "learner-pro",
    name: "Learner Pro",
    audience: "Dedicated Skill Builders",
    badge: "Proposed · ₹99–149/mo",
    monthlyPriceInr: 149,
    annualMonthlyPriceInr: 99,
    description:
      "Proposed subscription tier unlocking the full AI learning suite—adaptive roadmaps, conversational tutor assistance, and unlimited practice quizzes.",
    ctaLabel: "Inquire About Learner Pro",
    ctaTo: "/contact",
    highlighted: true,
    features: [
      "Everything in Starter",
      "Unlimited AI conversational tutor sessions",
      "Personalized multi-skill AI learning roadmaps",
      "AI-generated quizzes & adaptive assessments",
      "Priority access to live cohort discounts & certificates",
    ],
  },
  {
    id: "educator-studio",
    name: "Educator Studio",
    audience: "Approved Teachers & Creators",
    badge: "For Teachers",
    monthlyPriceInr: 0,
    annualMonthlyPriceInr: 0,
    description:
      "Publish free or paid courses and host live classes with zero upfront subscription—only a transparent platform share on paid enrollments.",
    ctaLabel: "Explore Teaching",
    ctaTo: "/teach",
    features: [
      "Use one unified account for learning & teaching",
      "Publish free and paid recorded courses",
      "Live class scheduling & booking tools",
      "AI-assisted quiz & curriculum outline drafting",
      "Transparent revenue & payout reporting",
    ],
  },
  {
    id: "institutions",
    name: "Institutions & Teams",
    audience: "Universities, Bootcamps & Enterprises",
    badge: "Custom",
    monthlyPriceInr: null,
    annualMonthlyPriceInr: null,
    description:
      "Equip cohorts and organizations with curated learning tracks, verified instructor rosters, and dedicated analytics.",
    ctaLabel: "Contact Partnerships",
    ctaTo: "/contact",
    features: [
      "Seat-based cohort provisioning & invoicing",
      "Private or public institutional course catalogs",
      "Custom AI skill-gap roadmaps for teams",
      "Dedicated onboarding & curriculum review",
      "Separated administrative governance controls",
    ],
  },
];

export const PRICING_COMPARISON_ROWS = [
  {
    capability: "Free community courses",
    starter: "Included",
    pro: "Included",
    educator: "Publish unlimited",
    institution: "Included + Private",
  },
  {
    capability: "Paid courses & live class bookings",
    starter: "Pay per course",
    pro: "Member discounts",
    educator: "Monetize globally",
    institution: "Volume licensing",
  },
  {
    capability: "AI Learning Roadmap & Tutor",
    starter: "Starter preview",
    pro: "Unlimited (₹99–149/mo)",
    educator: "Course studio tools",
    institution: "Org-wide tracks",
  },
  {
    capability: "Verified completion certificates",
    starter: "Per paid course",
    pro: "Included",
    educator: "Issued to learners",
    institution: "Co-branded",
  },
] as const;
