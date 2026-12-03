export interface NavItem {
  label: string;
  to: string;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: "Courses", to: "/courses" },
  { label: "How It Works", to: "/how-it-works" },
  { label: "For Teachers", to: "/teach" },
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "FAQ", to: "/faq" },
];

export const FOOTER_COLUMNS = [
  {
    title: "Platform",
    links: [
      { label: "Course Discovery", to: "/courses" },
      { label: "How It Works", to: "/how-it-works" },
      { label: "Pricing & Freemium", to: "/pricing" },
      { label: "For Teachers & Institutions", to: "/teach" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About SkillSphere AI", to: "/about" },
      { label: "Frequently Asked Questions", to: "/faq" },
      { label: "Contact & Partnerships", to: "/contact" },
    ],
  },
  {
    title: "Categories (Demo)",
    links: [
      { label: "AI & Machine Learning", to: "/courses?category=ai-ml" },
      { label: "Software Engineering", to: "/courses?category=software-engineering" },
      { label: "Product & UI Design", to: "/courses?category=product-design" },
      { label: "Cloud & DevOps", to: "/courses?category=cloud-devops" },
    ],
  },
] as const;
