import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { isPrivilegedAdminRole, type NotificationDto } from "@skillsphere/shared-types";
import {
  ArrowRight,
  Award,
  Bell,
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { Button, LinkButton } from "@/components/ui/Button";
import { BRAND } from "@/constants/brand";
import { PRIMARY_NAV_ITEMS } from "@/data/navigation";
import { useRealtimeSocket } from "@/hooks/useRealtimeSocket";
import { logoutUser } from "@/services/authService";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/communityService";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { cn } from "@/utils/cn";

const AUTH_NAV_ITEMS = [
  { label: "Courses", to: "/courses" },
  { label: "Dashboard", to: "/dashboard" },
  { label: "AI Hub", to: "/ai-hub" },
  { label: "Live", to: "/live-classes" },
  { label: "Messages", to: "/messages" },
  { label: "Billing", to: "/billing" },
] as const;

export function Navbar() {
  const navigate = useNavigate();
  const isMobileNavOpen = useUiStore((state) => state.isMobileNavOpen);
  const toggleMobileNav = useUiStore((state) => state.toggleMobileNav);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);

  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
      setMobileNavOpen(false);
      setAdminMenuOpen(false);
      setNotifOpen(false);
      navigate("/login");
    }
  };

  const isAdmin = isPrivilegedAdminRole(user?.adminRole);
  const desktopNavItems = user ? AUTH_NAV_ITEMS : PRIMARY_NAV_ITEMS;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-all duration-200",
        isScrolled
          ? "border-slate-200/90 bg-white/95 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.12)] backdrop-blur-md"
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
          to="/"
          onClick={() => setMobileNavOpen(false)}
          className="flex shrink-0 items-center rounded-lg focus:outline-none"
        >
          <span className="text-[18px] font-extrabold tracking-tight text-text-main">
            {BRAND.name}
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-0.5 lg:flex">
          {desktopNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150",
                  isActive
                    ? "bg-brand-primary/8 font-semibold text-brand-primary"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-main",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          {user ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  onClick={() => {
                    setAdminMenuOpen(false);
                    setNotifOpen((open) => !open);
                    if (!notifOpen) void refreshNotifications();
                  }}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition hover:bg-surface-bg hover:text-text-main"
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
                    className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-border-subtle bg-surface-card p-3 shadow-xl"
                  >
                    <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                      <span className="text-xs font-bold text-text-main">Notifications</span>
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
                          Mark all read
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
                              navigate(item.link || "/dashboard");
                            }}
                            className={`w-full rounded-xl p-2 text-left text-xs transition ${
                              item.isRead
                                ? "text-text-secondary hover:bg-surface-bg"
                                : "bg-brand-primary/5 font-medium text-text-main hover:bg-brand-primary/10"
                            }`}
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

              {user.capabilities.teacher ? (
                <LinkButton to="/teacher/dashboard" variant="ghost" size="sm">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Teacher Studio
                </LinkButton>
              ) : (
                <LinkButton to="/teach/apply" variant="ghost" size="sm">
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                  Teach
                </LinkButton>
              )}

              {isAdmin ? (
                <div className="relative">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-expanded={adminMenuOpen}
                    onClick={() => {
                      setNotifOpen(false);
                      setAdminMenuOpen((open) => !open);
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                    Admin
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  </Button>
                  {adminMenuOpen ? (
                    <div
                      role="menu"
                      aria-label="Administrator navigation"
                      className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-xl"
                    >
                      <Link
                        to="/owner"
                        onClick={() => setAdminMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-semibold text-brand-primary hover:bg-surface-muted"
                      >
                        Owner Control Center
                      </Link>
                      <Link
                        to="/admin/teacher-applications"
                        onClick={() => setAdminMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                      >
                        Teacher Approvals
                      </Link>
                      <Link
                        to="/admin/courses"
                        onClick={() => setAdminMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                      >
                        Course Moderation
                      </Link>
                      <Link
                        to="/admin/billing"
                        onClick={() => setAdminMenuOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-medium text-text-main hover:bg-surface-muted"
                      >
                        Billing &amp; Payouts
                      </Link>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <Link
                to="/profile"
                aria-label="Profile"
                title="Profile"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition hover:bg-surface-bg hover:text-text-main"
              >
                <User className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2.5 pl-2">
              <LinkButton to="/login" variant="ghost" size="sm" className="text-text-main">
                Log In
              </LinkButton>
              <LinkButton to="/register" variant="primary" size="sm" className="px-4">
                Sign Up Free
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleMobileNav}
          aria-expanded={isMobileNavOpen}
          aria-controls="mobile-navigation-drawer"
          aria-label={isMobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle text-text-secondary transition hover:bg-surface-bg hover:text-text-main lg:hidden"
        >
          {isMobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {isMobileNavOpen ? (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile navigation"
          className="border-t border-border-subtle bg-surface-card px-4 py-4 shadow-lg lg:hidden"
        >
          <p className="mb-3 text-xs font-medium text-text-secondary">{BRAND.tagline}</p>
          <div className="flex flex-col gap-1">
            {PRIMARY_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    isActive
                      ? "bg-brand-primary/10 font-semibold text-brand-primary"
                      : "text-text-main hover:bg-surface-muted",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border-subtle pt-4">
            {user ? (
              <>
                <LinkButton
                  to="/dashboard"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  Dashboard
                </LinkButton>
                <LinkButton
                  to="/ai-hub"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  AI Hub
                </LinkButton>
                <LinkButton
                  to="/live-classes"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  Live Classes
                </LinkButton>
                <LinkButton
                  to="/messages"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  Messages
                </LinkButton>
                <LinkButton
                  to="/billing"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  Billing
                </LinkButton>
                <LinkButton
                  to={user.capabilities.teacher ? "/teacher/dashboard" : "/teach/apply"}
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  {user.capabilities.teacher ? "Teacher Studio" : "Apply to Teach"}
                </LinkButton>
                {isAdmin ? (
                  <>
                    <LinkButton
                      to="/owner"
                      variant="primary"
                      size="sm"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      Owner Control Center
                    </LinkButton>
                    <LinkButton
                      to="/admin/teacher-applications"
                      variant="outline"
                      size="sm"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      Teacher Approvals
                    </LinkButton>
                    <LinkButton
                      to="/admin/courses"
                      variant="outline"
                      size="sm"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      Course Moderation
                    </LinkButton>
                    <LinkButton
                      to="/admin/billing"
                      variant="outline"
                      size="sm"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      Billing &amp; Payouts
                    </LinkButton>
                  </>
                ) : null}
                <LinkButton
                  to="/profile"
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  Profile
                </LinkButton>
                <Button variant="primary" size="sm" onClick={handleSignOut}>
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
