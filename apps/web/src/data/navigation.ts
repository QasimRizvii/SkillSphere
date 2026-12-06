export interface NavItem {
  label: string;
  to: string;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: "Explore Courses", to: "/courses" },
  { label: "AI Hub", to: "/ai-hub" },
  { label: "How It Works", to: "/how-it-works" },
  { label: "For Teachers", to: "/teach" },
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export const FOOTER_COLUMNS = [
  {
    title: "Platform",
    links: [
      { label: "Course Discovery", to: "/courses" },
      { label: "How It Works", to: "/how-it-works" },
      { label: "Live Classes", to: "/live-classes" },
      { label: "Pricing & Learner Pro", to: "/pricing" },
      { label: "Institutional Plans", to: "/institutional" },
    ],
  },
  {
    title: "Learning & Teaching",
    links: [
      { label: "AI & Machine Learning", to: "/courses?category=ai-ml" },
      { label: "Software Engineering", to: "/courses?category=software-engineering" },
      { label: "Product & UI Design", to: "/courses?category=product-design" },
      { label: "For Teachers", to: "/teach" },
      { label: "Verify Certificate", to: "/verify" },
    ],
  },
  {
    title: "Company & Support",
    links: [
      { label: "About SkillSphere", to: "/about" },
      { label: "Frequently Asked Questions", to: "/faq" },
      { label: "Apply to Teach", to: "/teach/apply" },
      { label: "Contact & Support", to: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Service", to: "/terms" },
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Refund Policy", to: "/refund-policy" },
      { label: "Teacher Agreement", to: "/teacher-agreement" },
      { label: "Copyright & DMCA", to: "/copyright-policy" },
    ],
  },
] as const;
