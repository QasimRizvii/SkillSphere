import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Award,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import brandMark from "@/assets/brand-mark.svg";
import { Button, LinkButton } from "@/components/ui/Button";
import { BRAND } from "@/constants/brand";
import { PRIMARY_NAV_ITEMS } from "@/data/navigation";
import { logoutUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { cn } from "@/utils/cn";

export function Navbar() {
  const navigate = useNavigate();
  const isMobileNavOpen = useUiStore((state) => state.isMobileNavOpen);
  const toggleMobileNav = useUiStore((state) => state.toggleMobileNav);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);

  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  const handleSignOut = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local memory session regardless of network response.
    } finally {
      clearSession();
      setMobileNavOpen(false);
      navigate("/login");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface-card/95 backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => setMobileNavOpen(false)}
          className="flex shrink-0 items-center gap-3 rounded-lg focus:outline-none"
        >
          <img src={brandMark} alt="SkillSphere AI logo" className="h-9 w-9 rounded-lg" />
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-text-main">{BRAND.name}</span>
            <span className="hidden text-[11px] font-medium text-text-secondary xl:block">
              {BRAND.tagline}
            </span>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition",
                  isActive
                    ? "bg-brand-primary/10 text-brand-primary"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-main",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <>
              <LinkButton to="/dashboard" variant="ghost" size="sm">
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                Dashboard
              </LinkButton>
              <LinkButton to="/ai-hub" variant="ghost" size="sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI Hub
              </LinkButton>
              {user.capabilities.teacher ? (
                <LinkButton to="/teacher/dashboard" variant="ghost" size="sm">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Teacher Studio
                </LinkButton>
              ) : (
                <LinkButton to="/teach/apply" variant="ghost" size="sm">
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                  Teach on SkillSphere
                </LinkButton>
              )}
              {user.adminRole === "admin" || user.adminRole === "super_admin" ? (
                <>
                  <LinkButton to="/admin/teacher-applications" variant="ghost" size="sm">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Teacher Approvals
                  </LinkButton>
                  <LinkButton to="/admin/courses" variant="ghost" size="sm">
                    Course Moderation
                  </LinkButton>
                </>
              ) : null}
              <LinkButton to="/profile" variant="outline" size="sm">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Profile
              </LinkButton>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <LinkButton to="/login" variant="outline" size="sm">
                Sign In
              </LinkButton>
              <LinkButton to="/register" variant="primary" size="sm">
                Get Started
              </LinkButton>
            </>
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
          className="border-t border-border-subtle bg-surface-card px-4 py-4 shadow-sm lg:hidden"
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
                      ? "bg-brand-primary/10 text-brand-primary"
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
                  to={user.capabilities.teacher ? "/teacher/dashboard" : "/teach/apply"}
                  variant="outline"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  {user.capabilities.teacher ? "Teacher Studio" : "Apply to Teach"}
                </LinkButton>
                {user.adminRole === "admin" || user.adminRole === "super_admin" ? (
                  <>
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
                  </>
                ) : null}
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
                  Sign In
                </LinkButton>
                <LinkButton
                  to="/register"
                  variant="primary"
                  size="sm"
                  onClick={() => setMobileNavOpen(false)}
                >
                  Get Started
                </LinkButton>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
