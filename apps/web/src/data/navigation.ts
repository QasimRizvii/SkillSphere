export interface NavItem {
  label: string;
  to: string;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: "Home", to: "/" },
  { label: "Courses", to: "/courses" },
  { label: "Categories", to: "/#categories" },
  { label: "About Us", to: "/about" },
  { label: "Instructors", to: "/#instructors" },
  { label: "Blog", to: "/#blog" },
  { label: "Contact", to: "/contact" },
];

export const FOOTER_QUICK_LINKS: NavItem[] = [
  { label: "About Us", to: "/about" },
  { label: "Courses", to: "/courses" },
  { label: "Instructors", to: "/#instructors" },
  { label: "Pricing", to: "/pricing" },
  { label: "Blog", to: "/#blog" },
  { label: "Contact Us", to: "/contact" },
];

export const FOOTER_SUPPORT_LINKS: NavItem[] = [
  { label: "Help Center", to: "/how-it-works" },
  { label: "FAQ", to: "/faq" },
  { label: "Terms & Conditions", to: "/terms" },
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Refund Policy", to: "/refund-policy" },
  { label: "Contact Support", to: "/contact" },
];

export const FOOTER_COLUMNS = [
  {
    title: "Quick Links",
    links: FOOTER_QUICK_LINKS,
  },
  {
    title: "Support",
    links: FOOTER_SUPPORT_LINKS,
  },
] as const;
