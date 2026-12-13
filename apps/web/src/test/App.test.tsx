import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PublicUserDto } from "@skillsphere/shared-types";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { AppRoutes } from "@/routes/AppRouter";
import { useAuthStore } from "@/store/authStore";
import { usePlatformStore } from "@/store/platformStore";

function makeTestUser(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "user-1",
    fullName: "Amina Patel",
    email: "amina@skillsphere-ai.example",
    capabilities: { learner: true, teacher: false },
    teacherStatus: "none",
    adminRole: "none",
    subscriptionTier: "free",
    isEmailVerified: true,
    status: "active",
    headline: "",
    bio: "",
    timezone: "UTC",
    preferredLanguage: "en",
    avatarUrl: null,
    mfaEnabled: false,
    lastLoginAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function CrashComponent(): never {
  throw new Error("Simulated component error");
}

function renderRoute(initialEntry: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SkillSphere Public Website & Navigation", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isInitialized: true,
    });
    usePlatformStore.setState({
      settings: null,
      cms: null,
      loaded: true,
    });
  });

  it("renders the landing page with hero heading, tagline, and primary landmarks", () => {
    render(<App />);
    const heading = screen.getByRole("heading", {
      level: 1,
      name: /Upgrade Your Skills\.\s*Advance Your Future\./i,
    });
    expect(heading).toBeInTheDocument();
    expect(
      screen.getAllByText("Learn Anything. Teach Everything. Grow Everywhere.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("link", { name: /Skip to main content/i })).toBeInTheDocument();
    const primaryNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    expect(primaryNav).toBeInTheDocument();
    expect(within(primaryNav).getByRole("link", { name: /^Home$/i })).toHaveAttribute("href", "/");
    expect(within(primaryNav).getByRole("button", { name: /^Courses$/i })).toBeInTheDocument();
    expect(within(primaryNav).getByRole("button", { name: /^Categories$/i })).toBeInTheDocument();
    expect(within(primaryNav).getByRole("link", { name: /^About Us$/i })).toHaveAttribute(
      "href",
      "/about",
    );
    expect(within(primaryNav).getByRole("link", { name: /^Instructors$/i })).toHaveAttribute(
      "href",
      "/#instructors",
    );
    expect(within(primaryNav).getByRole("link", { name: /^Blog$/i })).toHaveAttribute(
      "href",
      "/#blog",
    );
    expect(within(primaryNav).getByRole("link", { name: /^Contact$/i })).toHaveAttribute(
      "href",
      "/contact",
    );
    expect(
      within(primaryNav).queryByRole("link", { name: /^Become a Teacher$/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Login \/ Sign Up/i })).toHaveAttribute(
      "href",
      "/login",
    );

    const footer = screen.getByRole("contentinfo");
    expect(footer.className).toContain("bg-[#17112B]");
    expect(footer).toHaveTextContent(/Privacy Policy/i);
    expect(footer).toHaveTextContent(/Terms of Service/i);
    expect(footer).toHaveTextContent(/Newsletter/i);
    expect(screen.getByText(/30-Day Money-Back Guarantee/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Browse Top Categories/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Popular Courses/i })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Learn Smarter\. Achieve More\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /What Our Students Say/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Latest From Our Blog/i }),
    ).toBeInTheDocument();
  });

  it("opens Courses and Categories header dropdowns and validates newsletter email", async () => {
    const user = userEvent.setup();
    renderRoute("/");

    const primaryNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    await user.click(within(primaryNav).getByRole("button", { name: /^Courses$/i }));
    expect(screen.getByRole("menuitem", { name: /Free Courses/i })).toBeInTheDocument();

    await user.click(within(primaryNav).getByRole("button", { name: /^Categories$/i }));
    expect(screen.getByRole("menuitem", { name: /Browse All Categories/i })).toBeInTheDocument();

    // Open a blog article modal
    const readMoreBtns = screen.getAllByRole("button", { name: /Read More/i });
    await user.click(readMoreBtns[0]!);
    expect(screen.getByRole("link", { name: /Explore Related Courses/i })).toBeInTheDocument();

    // Newsletter validation check
    await user.click(screen.getByRole("button", { name: /^Subscribe$/i }));
    expect(await screen.findByText(/Please enter a valid email address\./i)).toBeInTheDocument();
  });

  it("navigates across all M1 public pages with exactly one h1 per route", async () => {
    const routes: Array<{ path: string; heading: RegExp }> = [
      { path: "/about", heading: /Building a global home for structured learning/i },
      { path: "/how-it-works", heading: /How SkillSphere connects learning/i },
      { path: "/courses", heading: /Explore Published Courses/i },
      { path: "/teach", heading: /Teach globally with structured tools/i },
      { path: "/pricing", heading: /Start free\. Upgrade only/i },
      { path: "/faq", heading: /Frequently asked questions/i },
      { path: "/contact", heading: /Start a conversation with our team/i },
      { path: "/does-not-exist", heading: /This route does not exist yet/i },
    ];

    for (const item of routes) {
      const { unmount } = renderRoute(item.path);
      const heading = await screen.findByRole("heading", { level: 1, name: item.heading });
      expect(heading).toBeInTheDocument();
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      unmount();
    }
  });

  it("toggles mobile navigation drawer accessibly", async () => {
    const user = userEvent.setup();
    renderRoute("/");

    const toggleButton = screen.getByRole("button", { name: /Open navigation menu/i });
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");

    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: /Mobile navigation/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Close navigation menu/i }));
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");
  });

  it("catches rendering errors with ErrorBoundary", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <CrashComponent />
      </ErrorBoundary>,
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Simulated component error")).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it("renders role-specific navigation for student, teacher, scoped admin, and super admin without exposing owner routes", async () => {
    const user = userEvent.setup();

    // 1. Student view
    useAuthStore.setState({
      accessToken: "test-token",
      user: makeTestUser({ fullName: "Student Sara" }),
      isInitialized: true,
    });
    const studentView = renderRoute("/courses");
    const studentNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    expect(within(studentNav).getByRole("link", { name: /^Dashboard$/i })).toBeInTheDocument();
    expect(within(studentNav).getByRole("link", { name: /^My Learning$/i })).toHaveAttribute(
      "href",
      "/my-learning",
    );
    expect(
      within(studentNav).getByRole("link", { name: /^Explore Courses$/i }),
    ).toBeInTheDocument();
    expect(within(studentNav).getByRole("link", { name: /^AI Hub$/i })).toBeInTheDocument();
    expect(within(studentNav).getByRole("link", { name: /^Certificates$/i })).toHaveAttribute(
      "href",
      "/dashboard?tab=certificates",
    );
    expect(within(studentNav).queryByText(/Admin Portal/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Notifications$/i })).toBeInTheDocument();
    studentView.unmount();

    // 2. Teacher view
    useAuthStore.setState({
      accessToken: "test-token",
      user: makeTestUser({
        fullName: "Prof. Vikram",
        capabilities: { learner: true, teacher: true },
        teacherStatus: "approved",
      }),
      isInitialized: true,
    });
    const teacherView = renderRoute("/courses");
    const teacherNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    expect(
      within(teacherNav).getByRole("link", { name: /^Teacher Dashboard$/i }),
    ).toBeInTheDocument();
    expect(within(teacherNav).getByRole("link", { name: /^Course Studio$/i })).toBeInTheDocument();
    expect(within(teacherNav).getByRole("link", { name: /^Live Classes$/i })).toBeInTheDocument();
    teacherView.unmount();

    // 3. Scoped Admin view (sees only permitted modules, not Settings or Website CMS)
    useAuthStore.setState({
      accessToken: "test-token",
      user: makeTestUser({
        fullName: "Moderator Lina",
        adminRole: "admin",
        adminPermissions: ["analytics:read", "courses:manage", "students:manage"],
      }),
      isInitialized: true,
    });
    const adminView = renderRoute("/courses");
    const adminNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    expect(within(adminNav).getByRole("link", { name: /^Admin Portal$/i })).toHaveAttribute(
      "href",
      "/admin",
    );
    expect(within(adminNav).getByRole("link", { name: /^Courses$/i })).toHaveAttribute(
      "href",
      "/admin?section=courses",
    );
    expect(within(adminNav).queryByText(/Settings/i)).not.toBeInTheDocument();
    expect(within(adminNav).queryByText(/Website CMS/i)).not.toBeInTheDocument();
    adminView.unmount();

    // 4. Super Admin view + Account dropdown Escape close
    useAuthStore.setState({
      accessToken: "test-token",
      user: makeTestUser({
        fullName: "Qasim Primary Admin",
        adminRole: "super_admin",
        capabilities: { learner: true, teacher: true },
      }),
      isInitialized: true,
    });
    renderRoute("/courses");
    const superNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    expect(within(superNav).getByRole("link", { name: /^Admin Portal$/i })).toHaveAttribute(
      "href",
      "/admin",
    );
    expect(within(superNav).getByRole("link", { name: /^Website CMS$/i })).toHaveAttribute(
      "href",
      "/admin?section=website",
    );

    const accountBtn = screen.getByRole("button", { name: /Account menu/i });
    await user.click(accountBtn);
    expect(screen.getByRole("menuitem", { name: /Admin Control Panel/i })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("menuitem", { name: /Admin Control Panel/i }),
    ).not.toBeInTheDocument();
  });
});
