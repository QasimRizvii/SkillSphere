import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  isOwnerAdminRole,
  isPrivilegedAdminRole,
  type NotificationDto,
  type PublicUserDto,
} from "@skillsphere/shared-types";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Crown,
  GraduationCap,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { Button, LinkButton } from "@/components/ui/Button";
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
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";
import { useUiStore } from "@/store/uiStore";
import { cn } from "@/utils/cn";

interface RoleNavConfig {
  roleLabel: string;
  primary: NavItem[];
  dropdownLabel: string | null;
  dropdownItems: NavItem[];
  mobileSecondary: NavItem[];
}

function getUserInitials(fullName: string | undefined): string {
  if (!fullName) return "SS";
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return "SS";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? first;
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

function isNavRouteActive(to: string, pathname: string, search: string): boolean {
  const [targetPath, targetQuery] = to.split("?");
  if (targetQuery) {
    if (pathname !== targetPath) return false;
    const expectedParams = new URLSearchParams(targetQuery);
    const currentParams = new URLSearchParams(search);
    const tab = expectedParams.get("tab");
    const currentTab = currentParams.get("tab");
    if (tab === "overview" && targetPath === "/owner" && !currentTab) {
      return true;
    }
    return currentTab === tab && tab !== null;
  }

  if (targetPath === "/dashboard") {
    const currentTab = new URLSearchParams(search).get("tab");
    return pathname === "/dashboard" && currentTab !== "certificates";
  }

  return pathname === targetPath || (targetPath !== "/" && pathname.startsWith(`${targetPath}/`));
}

function resolveRoleNav(
  user: PublicUserDto | null,
  cmsLinks: NavItem[] | undefined,
  t: (key: string, fallback?: string) => string,
): RoleNavConfig {
  if (!user) {
    const guestLinks = cmsLinks && cmsLinks.length > 0 ? cmsLinks : PRIMARY_NAV_ITEMS;
    return {
      roleLabel: "Guest",
      primary: guestLinks,
      dropdownLabel: null,
      dropdownItems: [],
      mobileSecondary: [],
    };
  }

  if (isOwnerAdminRole(user.adminRole)) {
    const ownerWorkspace: NavItem[] = [
      { label: "Billing & Payouts", to: "/admin/billing" },
      { label: "Teacher Approvals", to: "/admin/teacher-applications" },
      { label: "Course Moderation", to: "/admin/courses" },
      { label: t("nav.dashboard", "Student Dashboard"), to: "/dashboard" },
      { label: t("nav.teacherDashboard", "Teacher Studio"), to: "/teacher/dashboard" },
    ];
    return {
      roleLabel: user.adminRole === "super_admin" ? "Super Admin" : "Owner",
      primary: [
        { label: t("nav.ownerPortal", "Owner Portal"), to: "/owner?tab=overview" },
        { label: "Courses", to: "/owner?tab=courses" },
        { label: "Users", to: "/owner?tab=users" },
        { label: "Website CMS", to: "/owner?tab=cms" },
        { label: "Settings", to: "/owner?tab=settings" },
      ],
      dropdownLabel: t("nav.workspace", "Workspace"),
      dropdownItems: ownerWorkspace,
      mobileSecondary: ownerWorkspace,
    };
  }

  if (isPrivilegedAdminRole(user.adminRole)) {
    const adminExtras: NavItem[] = [
      { label: t("nav.exploreCourses", "Explore Courses"), to: "/courses" },
      { label: t("nav.messages", "Messages"), to: "/messages" },
    ];
    return {
      roleLabel: "Admin",
      primary: [
        { label: "Teacher Approvals", to: "/admin/teacher-applications" },
        { label: "Course Moderation", to: "/admin/courses" },
        { label: "Billing & Payouts", to: "/admin/billing" },
        { label: t("nav.dashboard", "Dashboard"), to: "/dashboard" },
        { label: t("nav.aiHub", "AI Hub"), to: "/ai-hub" },
      ],
      dropdownLabel: t("nav.more", "More"),
      dropdownItems: adminExtras,
      mobileSecondary: adminExtras,
    };
  }

  if (user.capabilities.teacher) {
    const teacherMore: NavItem[] = [
      { label: "Student Dashboard", to: "/dashboard" },
      { label: t("nav.exploreCourses", "Explore Courses"), to: "/courses" },
      { label: t("nav.aiHub", "AI Hub"), to: "/ai-hub" },
      { label: t("nav.billing", "Billing"), to: "/billing" },
    ];
    return {
      roleLabel: "Teacher",
      primary: [
        { label: t("nav.teacherDashboard", "Teacher Dashboard"), to: "/teacher/dashboard" },
        { label: t("nav.courseStudio", "Course Studio"), to: "/teacher/courses/new" },
        { label: t("nav.liveClasses", "Live Classes"), to: "/live-classes" },
        { label: t("nav.messages", "Messages"), to: "/messages" },
      ],
      dropdownLabel: t("nav.learning", "Learning"),
      dropdownItems: teacherMore,
      mobileSecondary: teacherMore,
    };
  }

  const studentMore: NavItem[] = [
    { label: t("nav.liveClasses", "Live Classes"), to: "/live-classes" },
    { label: t("nav.messages", "Messages"), to: "/messages" },
    { label: t("nav.billing", "Billing"), to: "/billing" },
    { label: "Teach on SkillSphere", to: "/teach/apply" },
  ];
  return {
    roleLabel: "Student",
    primary: [
      { label: t("nav.dashboard", "Dashboard"), to: "/dashboard" },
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
  const { t } = useI18n();

  const isMobileNavOpen = useUiStore((state) => state.isMobileNavOpen);
  const toggleMobileNav = useUiStore((state) => state.toggleMobileNav);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);

  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  const settings = usePlatformStore((state) => state.settings);
  const cms = usePlatformStore((state) => state.cms);

  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const siteName = settings?.siteName?.trim() || BRAND.name;
  const logoUrl = settings?.logoUrl?.trim() || null;
  const tagline = settings?.tagline?.trim() || BRAND.tagline;

  const isOwner = isOwnerAdminRole(user?.adminRole);
  const isAdmin = isPrivilegedAdminRole(user?.adminRole);

  const navConfig = useMemo(
    () => resolveRoleNav(user, cms?.navbarLinks, t),
    [user, cms?.navbarLinks, t],
  );

  const closeAllMenus = useCallback(() => {
    setNotifOpen(false);
    setWorkspaceMenuOpen(false);
    setProfileMenuOpen(false);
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
  }, [location.pathname, location.search, closeAllMenus, setMobileNavOpen]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        closeAllMenus();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeAllMenus();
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

  const renderRoleBadgeIcon = () => {
    if (isOwner) return <Crown className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />;
    if (isAdmin)
      return <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />;
    if (user?.capabilities.teacher) {
      return <GraduationCap className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />;
    }
    return <User className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />;
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-40 border-b transition-all duration-200",
        isScrolled
          ? "border-slate-200/90 bg-white/95 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-md"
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
          to={
            user
              ? isOwner
                ? "/owner"
                : user.capabilities.teacher
                  ? "/teacher/dashboard"
                  : "/dashboard"
              : "/"
          }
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
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-border-subtle"
            />
          ) : null}
          <span className="text-[18px] font-extrabold tracking-tight text-text-main">
            {siteName}
          </span>
        </Link>

        {/* Desktop Primary Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {navConfig.primary.map((item) => {
            const active = isNavRouteActive(item.to, location.pathname, location.search);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35",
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
                  "inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/35",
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
                    const active = isNavRouteActive(sub.to, location.pathname, location.search);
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
        </nav>

        {/* Right Controls (Shared Notification Bell + Desktop Auth/Profile + Mobile Menu Toggle) */}
        <div className="flex shrink-0 items-center gap-2">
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
                  className="fixed left-4 right-4 top-[68px] z-50 rounded-2xl border border-border-subtle bg-surface-card p-3 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80"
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
                            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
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
                                  prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
                                );
                                setUnreadCount((c) => Math.max(0, c - 1));
                              });
                            }
                            navigate(item.link || "/dashboard");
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
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName}
                      className="h-7 w-7 rounded-full object-cover ring-1 ring-border-subtle"
                    />
                  ) : (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-primary/12 text-xs font-bold text-brand-primary">
                      {getUserInitials(user.fullName)}
                    </span>
                  )}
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
                      <p className="truncate text-xs font-bold text-text-main">{user.fullName}</p>
                      <p className="truncate text-[11px] text-text-secondary">{user.email}</p>
                    </div>
                    <div className="mt-1.5 space-y-0.5">
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                      >
                        <User className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                        {t("nav.profileSettings", "Profile & Settings")}
                      </Link>
                      <Link
                        to="/messages"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="block rounded-lg px-2.5 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                      >
                        {t("nav.messages", "Messages")}
                      </Link>
                      <Link
                        to="/billing"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="block rounded-lg px-2.5 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                      >
                        Billing &amp; Plan
                      </Link>
                      {isOwner ? (
                        <Link
                          to="/owner"
                          role="menuitem"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-brand-primary hover:bg-brand-primary/8"
                        >
                          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                          Owner Control Center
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
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <LinkButton to="/login" variant="ghost" size="sm" className="text-text-main">
                {t("nav.logIn", "Log In")}
              </LinkButton>
              <LinkButton to="/register" variant="primary" size="sm" className="px-4">
                {t("nav.signUpFree", "Sign Up Free")}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            </div>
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

      {/* Mobile Navigation Drawer */}
      {isMobileNavOpen ? (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile navigation"
          className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-border-subtle bg-surface-card px-4 py-4 shadow-lg lg:hidden"
        >
          {user ? (
            <div className="mb-3 flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-9 w-9 rounded-full object-cover ring-1 ring-border-subtle"
                />
              ) : (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-primary/15 text-xs font-bold text-brand-primary">
                  {getUserInitials(user.fullName)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-text-main">{user.fullName}</p>
                <p className="truncate text-[11px] text-text-secondary">{user.email}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-semibold text-text-main ring-1 ring-border-subtle">
                {renderRoleBadgeIcon()}
                {navConfig.roleLabel}
              </span>
            </div>
          ) : (
            <p className="mb-3 text-xs font-medium text-text-secondary">{tagline}</p>
          )}

          <div className="flex flex-col gap-1">
            {navConfig.primary.map((item) => {
              const active = isNavRouteActive(item.to, location.pathname, location.search);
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
                  Profile
                </LinkButton>
                <Button variant="primary" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </Button>
              </>
            ) : (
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
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
