import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  hasAdminPermission,
  isPrivilegedAdminRole,
  type CategoryDto,
  type NotificationDto,
  type PublicUserDto,
} from "@skillsphere/shared-types";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Globe,
  GraduationCap,
  LogOut,
  Mail,
  Menu,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { Button, LinkButton } from "@/components/ui/Button";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { BRAND } from "@/constants/brand";
import { PRIMARY_NAV_ITEMS, type NavItem } from "@/data/navigation";
import { useRealtimeSocket } from "@/hooks/useRealtimeSocket";
import { useI18n } from "@/i18n/I18nProvider";
import { logoutUser } from "@/services/authService";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/communityService";
import { listPublicCategories } from "@/services/courseService";
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";
import { useUiStore } from "@/store/uiStore";
import { resolveCategoryIcon } from "@/utils/categoryIcons";
import { cn } from "@/utils/cn";
import { resolveMediaSrc, resolveRoleHomePath } from "@/utils/courseFormat";

interface RoleNavConfig {
  roleLabel: string;
  primary: NavItem[];
  dropdownLabel: string | null;
  dropdownItems: NavItem[];
  mobileSecondary: NavItem[];
}

const GUEST_COURSE_SUBLINKS = [
  { label: "All Courses", description: "Browse the complete published catalog", to: "/courses" },
  {
    label: "Free Courses",
    description: "Start learning immediately at ₹0",
    to: "/courses?priceType=free",
  },
  {
    label: "Paid Certificates",
    description: "In-depth cohort & self-paced programs",
    to: "/courses?priceType=paid",
  },
  {
    label: "AI Learning Hub",
    description: "AI tutor, roadmaps & topic explainer",
    to: "/ai-hub",
  },
  {
    label: "Live Classes",
    description: "Join interactive instructor sessions",
    to: "/live-classes",
  },
] as const;

function isNavRouteActive(to: string, pathname: string, search: string, hash: string): boolean {
  if (to.startsWith("/#")) {
    return pathname === "/" && hash === to.slice(1);
  }

  const [targetPath, targetQuery] = to.split("?");
  if (targetPath === "/") {
    return pathname === "/" && !hash;
  }
  if (targetQuery) {
    if (pathname !== targetPath) return false;
    const expectedParams = new URLSearchParams(targetQuery);
    const currentParams = new URLSearchParams(search);
    for (const [k, v] of expectedParams.entries()) {
      if (currentParams.get(k) !== v) return false;
    }
    return true;
  }

  if (targetPath === "/admin") {
    const currentSection = new URLSearchParams(search).get("section");
    return pathname === "/admin" && (!currentSection || currentSection === "overview");
  }

  if (targetPath === "/dashboard") {
    const currentTab = new URLSearchParams(search).get("tab");
    return pathname === "/dashboard" && currentTab !== "certificates";
  }

  if (targetPath === "/teacher/dashboard") {
    const currentTab = new URLSearchParams(search).get("tab");
    return pathname === "/teacher/dashboard" && (!currentTab || currentTab === "overview");
  }

  return pathname === targetPath || (targetPath !== "/" && pathname.startsWith(`${targetPath}/`));
}

function resolveRoleNav(
  user: PublicUserDto | null,
  cmsLinks: NavItem[] | undefined,
  t: (key: string, fallback?: string) => string,
): RoleNavConfig {
  if (!user) {
    const isLegacyCmsNav =
      cmsLinks &&
      cmsLinks.some(
        (item) =>
          item.label === "Teach on SkillSphere" ||
          item.label === "Explore Courses" ||
          item.to === "/how-it-works" ||
          item.to === "/teach",
      );
    const sanitizedCmsLinks = cmsLinks?.filter(
      (item) =>
        item.to !== "/teach" && item.label !== "Become a Teacher" && item.label !== "Teachers",
    );
    const guestLinks =
      sanitizedCmsLinks && sanitizedCmsLinks.length > 0 && !isLegacyCmsNav
        ? sanitizedCmsLinks
        : PRIMARY_NAV_ITEMS;
    return {
      roleLabel: "Guest",
      primary: guestLinks,
      dropdownLabel: null,
      dropdownItems: [],
      mobileSecondary: [],
    };
  }

  if (isPrivilegedAdminRole(user.adminRole)) {
    const primary: NavItem[] = [{ label: t("nav.adminPortal", "Admin Portal"), to: "/admin" }];
    if (hasAdminPermission(user, "courses:manage")) {
      primary.push({ label: "Courses", to: "/admin?section=courses" });
    }
    if (hasAdminPermission(user, "students:manage")) {
      primary.push({ label: "Students", to: "/admin?section=students" });
    }
    if (hasAdminPermission(user, "website:manage")) {
      primary.push({ label: "Website CMS", to: "/admin?section=website" });
    }
    if (hasAdminPermission(user, "settings:manage")) {
      primary.push({ label: "Settings", to: "/admin?section=settings" });
    }

    const adminWorkspace: NavItem[] = [];
    if (hasAdminPermission(user, "teachers:manage")) {
      adminWorkspace.push({ label: "Teachers", to: "/admin?section=teachers" });
    }
    if (hasAdminPermission(user, "finance:manage")) {
      adminWorkspace.push({ label: "Payments & Finance", to: "/admin?section=finance" });
    }
    adminWorkspace.push({ label: t("nav.myLearning", "My Learning"), to: "/my-learning" });
    adminWorkspace.push({ label: t("nav.dashboard", "Student Dashboard"), to: "/dashboard" });
    if (user.capabilities.teacher) {
      adminWorkspace.push({
        label: t("nav.teacherDashboard", "Teacher Studio"),
        to: "/teacher/dashboard",
      });
    }
    adminWorkspace.push({ label: t("nav.messages", "Messages"), to: "/messages" });

    return {
      roleLabel: user.adminRole === "super_admin" ? "Super Admin" : "Admin",
      primary,
      dropdownLabel: t("nav.workspace", "Workspace"),
      dropdownItems: adminWorkspace,
      mobileSecondary: adminWorkspace,
    };
  }

  if (user.capabilities.teacher) {
    const teacherMore: NavItem[] = [
      { label: "Students", to: "/teacher/dashboard?tab=students" },
      { label: "Assignments", to: "/teacher/dashboard?tab=assignments" },
      { label: "Earnings", to: "/teacher/dashboard?tab=earnings" },
      { label: "Analytics", to: "/teacher/dashboard?tab=analytics" },
      { label: t("nav.messages", "Messages"), to: "/messages" },
      { label: t("nav.myLearning", "My Learning"), to: "/my-learning" },
      { label: "Student Learning View", to: "/dashboard" },
      { label: t("nav.exploreCourses", "Explore Courses"), to: "/courses" },
      { label: t("nav.aiHub", "AI Hub"), to: "/ai-hub" },
    ];
    return {
      roleLabel: "Teacher",
      primary: [
        { label: t("nav.teacherDashboard", "Teacher Dashboard"), to: "/teacher/dashboard" },
        { label: "My Courses", to: "/teacher/dashboard?tab=courses" },
        { label: t("nav.courseStudio", "Course Studio"), to: "/teacher/courses/new" },
        { label: t("nav.liveClasses", "Live Classes"), to: "/live-classes" },
      ],
      dropdownLabel: "Teaching Workspace",
      dropdownItems: teacherMore,
      mobileSecondary: teacherMore,
    };
  }

  const studentMore: NavItem[] = [
    { label: "Home", to: "/" },
    { label: t("nav.liveClasses", "Live Classes"), to: "/live-classes" },
    { label: "Community & Messages", to: "/messages" },
    { label: "Achievements", to: "/my-learning?tab=completed" },
    { label: "Profile & Settings", to: "/profile" },
    { label: t("nav.billing", "Billing"), to: "/billing" },
  ];
  return {
    roleLabel: "Student",
    primary: [
      { label: t("nav.dashboard", "Dashboard"), to: "/dashboard" },
      { label: t("nav.myLearning", "My Learning"), to: "/my-learning" },
      { label: t("nav.exploreCourses", "Explore Courses"), to: "/courses" },
      { label: t("nav.aiHub", "AI Hub"), to: "/ai-hub" },
      { label: t("nav.certificates", "Certificates"), to: "/dashboard?tab=certificates" },
    ],
    dropdownLabel: t("nav.more", "More"),
    dropdownItems: studentMore,
    mobileSecondary: studentMore,
  };
}

export function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { t } = useI18n();

  const isMobileNavOpen = useUiStore((state) => state.isMobileNavOpen);
  const toggleMobileNav = useUiStore((state) => state.toggleMobileNav);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);

  const user = useAuthStore((state) => state.user);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const clearSession = useAuthStore((state) => state.clearSession);

  const settings = usePlatformStore((state) => state.settings);
  const cms = usePlatformStore((state) => state.cms);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [coursesDropdownOpen, setCoursesDropdownOpen] = useState(false);
  const [categoriesDropdownOpen, setCategoriesDropdownOpen] = useState(false);
  const [searchBarOpen, setSearchBarOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [navSearch, setNavSearch] = useState("");

  const siteName = settings?.siteName?.trim() || BRAND.name;
  const logoUrl = resolveMediaSrc(settings?.logoUrl?.trim() || null);
  const tagline = settings?.tagline?.trim() || BRAND.tagline;
  const supportEmail = settings?.supportEmail?.trim() || BRAND.supportEmail;
  const supportPhone = settings?.supportPhone?.trim() || "";

  const isAdmin = isPrivilegedAdminRole(user?.adminRole);

  const navConfig = useMemo(
    () => resolveRoleNav(user, cms?.navbarLinks, t),
    [user, cms?.navbarLinks, t],
  );

  const closeAllMenus = useCallback(() => {
    setNotifOpen(false);
    setWorkspaceMenuOpen(false);
    setProfileMenuOpen(false);
    setCoursesDropdownOpen(false);
    setCategoriesDropdownOpen(false);
  }, []);

  useEffect(() => {
    let active = true;
    listPublicCategories()
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    closeAllMenus();
    setMobileNavOpen(false);
    setSearchBarOpen(false);
  }, [location.pathname, location.search, location.hash, closeAllMenus, setMobileNavOpen]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        closeAllMenus();
        setSearchBarOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeAllMenus();
        setSearchBarOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeAllMenus, setMobileNavOpen]);

  useEffect(() => {
    if (searchBarOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [searchBarOpen]);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await listNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Non-fatal in background navbar poll
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    void refreshNotifications();
  }, [refreshNotifications, user]);

  useRealtimeSocket({
    onNotificationNew: (payload) => {
      const note = (payload as { notification?: NotificationDto })?.notification;
      if (!note) return;
      setNotifications((prev) => [note, ...prev]);
      setUnreadCount((count) => count + 1);
    },
  });

  const handleSignOut = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local memory session regardless of network response.
    } finally {
      clearSession();
      closeAllMenus();
      setMobileNavOpen(false);
      navigate("/login");
    }
  };

  const handleHeaderSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = navSearch.trim();
    closeAllMenus();
    setSearchBarOpen(false);
    setMobileNavOpen(false);
    navigate(q ? `/courses?q=${encodeURIComponent(q)}` : "/courses");
  };

  const renderRoleBadgeIcon = () => {
    if (isAdmin)
      return <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />;
    if (user?.capabilities.teacher) {
      return <GraduationCap className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />;
    }
    return <User className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />;
  };

  return (
    <>
      {/* Slim Top Announcement Bar (scrolls cleanly with page) */}
      <div className="border-b border-white/10 bg-[#17112B] text-[11px] text-white/90 sm:text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={`mailto:${supportEmail}`}
              className="inline-flex items-center gap-1.5 transition hover:text-white"
            >
              <Mail className="h-3 w-3 text-[#A58DF5]" aria-hidden="true" />
              <span className="hidden sm:inline">{supportEmail}</span>
              <span className="sm:hidden">Support</span>
            </a>
            {supportPhone ? (
              <span className="hidden items-center gap-1.5 text-white/80 md:inline-flex">
                <Phone className="h-3 w-3 text-[#A58DF5]" aria-hidden="true" />
                {supportPhone}
              </span>
            ) : null}
          </div>

          <Link
            to="/refund-policy"
            className="inline-flex items-center gap-1.5 font-medium text-white transition hover:text-violet-200"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            <span>30-Day Money-Back Guarantee</span>
          </Link>

          <div className="hidden items-center gap-3 md:flex">
            <span className="text-white/70">Follow Us:</span>
            <Link
              to="/about"
              aria-label="About SkillSphere AI"
              className="text-white/85 transition hover:text-white"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/contact"
              aria-label="Contact SkillSphere AI"
              className="text-white/85 transition hover:text-white"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <header ref={headerRef} className="sticky top-0 z-40">
        {/* Main Sticky Navigation Bar */}
        <div
          className={cn(
            "border-b transition-all duration-200",
            isScrolled
              ? "border-border-subtle bg-surface-card/98 shadow-[0_8px_24px_-12px_rgba(23,17,43,0.16)] backdrop-blur-md"
              : "border-border-subtle bg-surface-card/95 backdrop-blur-sm",
          )}
        >
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
          >
            Skip to main content
          </a>

          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <Link
              to={resolveRoleHomePath(user)}
              onClick={() => {
                closeAllMenus();
                setMobileNavOpen(false);
              }}
              className="flex shrink-0 items-center gap-2.5 rounded-lg py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
            >
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={`${siteName} logo`}
                  className="h-9 w-9 rounded-xl object-cover ring-1 ring-border-subtle"
                />
              ) : (
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5422A8] to-[#7138C8] text-white shadow-sm">
                  <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              )}
              <div className="leading-tight">
                <span className="block text-[18px] font-extrabold tracking-tight text-text-main">
                  {siteName}
                </span>
                <span className="hidden text-[10px] font-medium text-text-secondary sm:block">
                  {tagline}
                </span>
              </div>
            </Link>

            {/* Desktop Primary Navigation */}
            <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
              {!user ? (
                <>
                  {navConfig.primary.map((item) => {
                    const active = isNavRouteActive(
                      item.to,
                      location.pathname,
                      location.search,
                      location.hash,
                    );

                    if (item.label === "Courses") {
                      return (
                        <div key={item.to} className="relative">
                          <button
                            type="button"
                            aria-expanded={coursesDropdownOpen}
                            aria-haspopup="menu"
                            onClick={() => {
                              setCategoriesDropdownOpen(false);
                              setSearchBarOpen(false);
                              setCoursesDropdownOpen((open) => !open);
                            }}
                            className={cn(
                              "relative inline-flex items-center gap-1 whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35",
                              active || coursesDropdownOpen
                                ? "font-semibold text-brand-primary"
                                : "text-text-main/80 hover:text-brand-primary",
                            )}
                          >
                            Courses
                            <ChevronDown
                              className={cn(
                                "h-3.5 w-3.5 transition-transform",
                                coursesDropdownOpen && "rotate-180",
                              )}
                              aria-hidden="true"
                            />
                          </button>
                          {coursesDropdownOpen ? (
                            <div
                              role="menu"
                              aria-label="Courses menu"
                              className="absolute left-0 z-50 mt-2 w-72 rounded-2xl border border-border-subtle bg-surface-card p-2 shadow-xl"
                            >
                              {GUEST_COURSE_SUBLINKS.map((sub) => (
                                <Link
                                  key={sub.to}
                                  to={sub.to}
                                  role="menuitem"
                                  onClick={() => setCoursesDropdownOpen(false)}
                                  className="block rounded-xl px-3 py-2.5 transition hover:bg-surface-muted"
                                >
                                  <p className="text-xs font-bold text-text-main">{sub.label}</p>
                                  <p className="mt-0.5 text-[11px] text-text-secondary">
                                    {sub.description}
                                  </p>
                                </Link>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    }

                    if (item.label === "Categories") {
                      return (
                        <div key={item.to} className="relative">
                          <button
                            type="button"
                            aria-expanded={categoriesDropdownOpen}
                            aria-haspopup="menu"
                            onClick={() => {
                              setCoursesDropdownOpen(false);
                              setSearchBarOpen(false);
                              setCategoriesDropdownOpen((open) => !open);
                            }}
                            className={cn(
                              "relative inline-flex items-center gap-1 whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35",
                              active || categoriesDropdownOpen
                                ? "font-semibold text-brand-primary"
                                : "text-text-main/80 hover:text-brand-primary",
                            )}
                          >
                            Categories
                            <ChevronDown
                              className={cn(
                                "h-3.5 w-3.5 transition-transform",
                                categoriesDropdownOpen && "rotate-180",
                              )}
                              aria-hidden="true"
                            />
                          </button>
                          {categoriesDropdownOpen ? (
                            <div
                              role="menu"
                              aria-label="Categories menu"
                              className="absolute left-0 z-50 mt-2 w-72 rounded-2xl border border-border-subtle bg-surface-card p-2 shadow-xl"
                            >
                              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                                {categories.slice(0, 10).map((cat) => {
                                  const Icon = resolveCategoryIcon(cat.icon, cat.slug || cat.name);
                                  return (
                                    <Link
                                      key={cat.id}
                                      to={`/courses?category=${encodeURIComponent(cat.slug)}`}
                                      role="menuitem"
                                      onClick={() => setCategoriesDropdownOpen(false)}
                                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium text-text-main transition hover:bg-surface-muted"
                                    >
                                      <span className="inline-flex min-w-0 items-center gap-2">
                                        <Icon
                                          className="h-3.5 w-3.5 shrink-0 text-brand-primary"
                                          aria-hidden="true"
                                        />
                                        <span className="truncate">{cat.name}</span>
                                      </span>
                                      {typeof cat.courseCount === "number" ? (
                                        <span className="shrink-0 text-[11px] text-text-secondary">
                                          {cat.courseCount}
                                        </span>
                                      ) : null}
                                    </Link>
                                  );
                                })}
                              </div>
                              <div className="mt-1.5 border-t border-border-subtle pt-1.5">
                                <Link
                                  to="/courses"
                                  role="menuitem"
                                  onClick={() => setCategoriesDropdownOpen(false)}
                                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-brand-primary hover:bg-brand-primary/8"
                                >
                                  Browse All Categories
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35",
                          active
                            ? "font-semibold text-brand-primary after:absolute after:bottom-0 after:left-3 after:right-3 after:h-0.5 after:rounded-full after:bg-brand-primary"
                            : "text-text-main/80 hover:text-brand-primary",
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </>
              ) : (
                <>
                  {navConfig.primary.map((item) => {
                    const active = isNavRouteActive(
                      item.to,
                      location.pathname,
                      location.search,
                      location.hash,
                    );
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35 xl:px-3 xl:text-sm",
                          active
                            ? "bg-brand-primary/10 font-semibold text-brand-primary"
                            : "text-text-secondary hover:bg-surface-muted hover:text-text-main",
                        )}
                      >
                        {item.label}
                      </Link>
                    );
                  })}

                  {navConfig.dropdownLabel && navConfig.dropdownItems.length > 0 ? (
                    <div className="relative">
                      <button
                        type="button"
                        aria-expanded={workspaceMenuOpen}
                        aria-haspopup="menu"
                        onClick={() => {
                          setNotifOpen(false);
                          setProfileMenuOpen(false);
                          setWorkspaceMenuOpen((open) => !open);
                        }}
                        className={cn(
                          "inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35 xl:px-3 xl:text-sm",
                          workspaceMenuOpen
                            ? "bg-surface-muted text-text-main"
                            : "text-text-secondary hover:bg-surface-muted hover:text-text-main",
                        )}
                      >
                        {navConfig.dropdownLabel}
                        <ChevronDown
                          className={cn(
                            "h-3.5 w-3.5 transition-transform",
                            workspaceMenuOpen && "rotate-180",
                          )}
                          aria-hidden="true"
                        />
                      </button>

                      {workspaceMenuOpen ? (
                        <div
                          role="menu"
                          aria-label={`${navConfig.dropdownLabel} navigation`}
                          className="absolute left-0 z-50 mt-2 w-56 rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-xl"
                        >
                          {navConfig.dropdownItems.map((sub) => {
                            const active = isNavRouteActive(
                              sub.to,
                              location.pathname,
                              location.search,
                              location.hash,
                            );
                            return (
                              <Link
                                key={sub.to}
                                to={sub.to}
                                role="menuitem"
                                onClick={() => setWorkspaceMenuOpen(false)}
                                className={cn(
                                  "block rounded-lg px-3 py-2 text-xs font-medium transition",
                                  active
                                    ? "bg-brand-primary/10 font-semibold text-brand-primary"
                                    : "text-text-main hover:bg-surface-muted",
                                )}
                              >
                                {sub.label}
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </nav>

            {/* Right Controls (Search + Cart/Billing + Notifications + Auth/Profile + Mobile Menu Toggle) */}
            <div className="flex shrink-0 items-center gap-2">
              <div className="relative hidden lg:flex lg:items-center lg:gap-1.5">
                {searchBarOpen ? (
                  <form
                    onSubmit={handleHeaderSearch}
                    role="search"
                    aria-label="Header course search"
                    className="flex items-center gap-1.5"
                  >
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={navSearch}
                      onChange={(e) => setNavSearch(e.target.value)}
                      aria-label="Quick catalog search"
                      placeholder="Search courses..."
                      className="h-9 w-48 rounded-lg border border-border-subtle bg-surface-bg px-3 text-xs text-text-main placeholder:text-text-secondary/80 focus:border-brand-primary focus:bg-surface-card focus:outline-none"
                    />
                    <Button type="submit" variant="primary" size="sm">
                      Search
                    </Button>
                  </form>
                ) : (
                  <button
                    type="button"
                    aria-label="Toggle header course search"
                    onClick={() => {
                      closeAllMenus();
                      setSearchBarOpen(true);
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-main/80 transition hover:bg-surface-muted hover:text-brand-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35"
                  >
                    <Search className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>
                )}

                <Link
                  to={user ? "/billing" : "/courses?priceType=paid"}
                  aria-label="Course billing and paid courses"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-main/80 transition hover:bg-surface-muted hover:text-brand-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35"
                >
                  <ShoppingCart className="h-4.5 w-4.5" aria-hidden="true" />
                </Link>
              </div>

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    onClick={() => {
                      setWorkspaceMenuOpen(false);
                      setProfileMenuOpen(false);
                      setNotifOpen((open) => !open);
                      if (!notifOpen) void refreshNotifications();
                    }}
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition hover:bg-surface-bg hover:text-text-main focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35"
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    {unreadCount > 0 ? (
                      <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-primary px-1 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>

                  {notifOpen ? (
                    <div
                      role="region"
                      aria-label="Notifications list"
                      className="fixed left-4 right-4 top-[104px] z-50 rounded-2xl border border-border-subtle bg-surface-card p-3 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80"
                    >
                      <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                        <span className="text-xs font-bold text-text-main">
                          {t("nav.notifications", "Notifications")}
                        </span>
                        {unreadCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              void markAllNotificationsRead().then(() => {
                                setNotifications((prev) =>
                                  prev.map((n) => ({ ...n, isRead: true })),
                                );
                                setUnreadCount(0);
                              });
                            }}
                            className="text-[11px] font-semibold text-brand-primary hover:underline"
                          >
                            {t("nav.markAllRead", "Mark all read")}
                          </button>
                        ) : null}
                      </div>
                      <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-3 text-center text-xs text-text-secondary">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.slice(0, 8).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                if (!item.isRead) {
                                  void markNotificationRead(item.id).then(() => {
                                    setNotifications((prev) =>
                                      prev.map((n) =>
                                        n.id === item.id ? { ...n, isRead: true } : n,
                                      ),
                                    );
                                    setUnreadCount((c) => Math.max(0, c - 1));
                                  });
                                }
                                navigate(item.link || resolveRoleHomePath(user));
                              }}
                              className={cn(
                                "w-full rounded-xl p-2 text-left text-xs transition",
                                item.isRead
                                  ? "text-text-secondary hover:bg-surface-bg"
                                  : "bg-brand-primary/5 font-medium text-text-main hover:bg-brand-primary/10",
                              )}
                            >
                              <p className="font-semibold text-text-main">{item.title}</p>
                              <p className="mt-0.5 line-clamp-2 text-[11px] text-text-secondary">
                                {item.body}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {user ? (
                <div className="hidden items-center gap-2 lg:flex">
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Account menu"
                      aria-expanded={profileMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => {
                        setNotifOpen(false);
                        setWorkspaceMenuOpen(false);
                        setProfileMenuOpen((open) => !open);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-2.5 py-1.5 text-left transition hover:bg-surface-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35"
                    >
                      <UserAvatar src={user.avatarUrl} name={user.fullName} size="sm" />
                      <span className="hidden max-w-[120px] truncate text-xs font-semibold text-text-main xl:inline">
                        {user.fullName.split(" ")[0]}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-bg px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                        {renderRoleBadgeIcon()}
                        {navConfig.roleLabel}
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 text-text-secondary transition-transform",
                          profileMenuOpen && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    {profileMenuOpen ? (
                      <div
                        role="menu"
                        aria-label="Account navigation"
                        className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-border-subtle bg-surface-card p-2 shadow-xl"
                      >
                        <div className="border-b border-border-subtle px-2.5 pb-2.5 pt-1">
                          <p className="truncate text-xs font-bold text-text-main">
                            {user.fullName}
                          </p>
                          <p className="truncate text-[11px] text-text-secondary">{user.email}</p>
                        </div>
                        <div className="mt-1.5 space-y-0.5">
                          <Link
                            to={resolveRoleHomePath(user)}
                            role="menuitem"
                            onClick={() => setProfileMenuOpen(false)}
                            className="block rounded-lg px-2.5 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                          >
                            Workspace Home
                          </Link>
                          <Link
                            to="/profile"
                            role="menuitem"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                          >
                            <Settings
                              className="h-3.5 w-3.5 text-text-secondary"
                              aria-hidden="true"
                            />
                            Profile &amp; Settings
                          </Link>
                          <Link
                            to="/billing"
                            role="menuitem"
                            onClick={() => setProfileMenuOpen(false)}
                            className="block rounded-lg px-2.5 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                          >
                            Billing &amp; Plan
                          </Link>
                          {isAdmin ? (
                            <Link
                              to="/admin"
                              role="menuitem"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-primary/8"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Admin Control Panel
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <Button variant="outline" size="sm" onClick={handleSignOut}>
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("nav.signOut", "Sign Out")}
                  </Button>
                </div>
              ) : isInitialized ? (
                <div className="hidden items-center gap-2 lg:flex">
                  <LinkButton to="/login" variant="primary" size="sm" className="px-4 py-2 text-xs">
                    Login / Sign Up
                  </LinkButton>
                </div>
              ) : (
                <div className="hidden h-9 w-32 animate-pulse rounded-lg bg-surface-muted lg:block" />
              )}

              <button
                type="button"
                onClick={() => {
                  closeAllMenus();
                  toggleMobileNav();
                }}
                aria-expanded={isMobileNavOpen}
                aria-controls="mobile-navigation-drawer"
                aria-label={isMobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition hover:bg-surface-bg hover:text-text-main lg:hidden"
              >
                {isMobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileNavOpen ? (
          <nav
            id="mobile-navigation-drawer"
            aria-label="Mobile navigation"
            className="max-h-[calc(100vh-6rem)] overflow-y-auto border-b border-border-subtle bg-surface-card px-4 py-4 shadow-lg lg:hidden"
          >
            {user ? (
              <div className="mb-3 flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3">
                <UserAvatar src={user.avatarUrl} name={user.fullName} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-text-main">{user.fullName}</p>
                  <p className="truncate text-[11px] text-text-secondary">{user.email}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-semibold text-text-main ring-1 ring-border-subtle">
                  {renderRoleBadgeIcon()}
                  {navConfig.roleLabel}
                </span>
              </div>
            ) : null}

            <form onSubmit={handleHeaderSearch} role="search" className="mb-3 flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={navSearch}
                  onChange={(e) => setNavSearch(e.target.value)}
                  aria-label="Search courses mobile"
                  placeholder="Search courses..."
                  className="h-10 w-full rounded-xl border border-border-subtle bg-surface-bg pl-9 pr-3 text-sm text-text-main placeholder:text-text-secondary/80 focus:border-brand-primary focus:outline-none"
                />
              </div>
              <Button type="submit" variant="primary" size="sm">
                Go
              </Button>
            </form>

            <div className="flex flex-col gap-1">
              {navConfig.primary.map((item) => {
                const active = isNavRouteActive(
                  item.to,
                  location.pathname,
                  location.search,
                  location.hash,
                );
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={cn(
                      "rounded-lg px-3 py-2.5 text-sm font-medium transition",
                      active
                        ? "bg-brand-primary/10 font-semibold text-brand-primary"
                        : "text-text-main hover:bg-surface-muted",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {!user && categories.length > 0 ? (
              <div className="mt-3 border-t border-border-subtle pt-3">
                <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                  Top Categories
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {categories.slice(0, 6).map((cat) => (
                    <LinkButton
                      key={cat.id}
                      to={`/courses?category=${encodeURIComponent(cat.slug)}`}
                      variant="outline"
                      size="sm"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      <span className="truncate">{cat.name}</span>
                    </LinkButton>
                  ))}
                </div>
              </div>
            ) : null}

            {navConfig.mobileSecondary.length > 0 ? (
              <div className="mt-3 border-t border-border-subtle pt-3">
                <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                  {navConfig.dropdownLabel ?? "More"}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {navConfig.mobileSecondary.map((sub) => (
                    <LinkButton
                      key={sub.to}
                      to={sub.to}
                      variant="outline"
                      size="sm"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      {sub.label}
                    </LinkButton>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border-subtle pt-4">
              {user ? (
                <>
                  <LinkButton
                    to="/profile"
                    variant="outline"
                    size="sm"
                    onClick={() => setMobileNavOpen(false)}
                  >
                    Profile &amp; Settings
                  </LinkButton>
                  <Button variant="primary" size="sm" onClick={handleSignOut}>
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </Button>
                </>
              ) : isInitialized ? (
                <>
                  <LinkButton
                    to="/login"
                    variant="outline"
                    size="sm"
                    onClick={() => setMobileNavOpen(false)}
                  >
                    Log In
                  </LinkButton>
                  <LinkButton
                    to="/register"
                    variant="primary"
                    size="sm"
                    onClick={() => setMobileNavOpen(false)}
                  >
                    Sign Up Free
                  </LinkButton>
                </>
              ) : null}
            </div>
          </nav>
        ) : null}
      </header>
    </>
  );
}
