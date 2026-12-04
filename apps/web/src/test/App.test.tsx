import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { AppRoutes } from "@/routes/AppRouter";
import { useAuthStore } from "@/store/authStore";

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

describe("SkillSphere AI Public Website & Navigation", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isInitialized: true,
    });
  });

  it("renders the landing page with hero heading, tagline, and primary landmarks", () => {
    render(<App />);
    const heading = screen.getByRole("heading", { level: 1, name: /SkillSphere AI/i });
    expect(heading).toBeInTheDocument();
    expect(
      screen.getAllByText("Learn Anything. Teach Everything. Grow Everywhere.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("link", { name: /Skip to main content/i })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /Primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Log In$/i })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /^Sign Up Free$/i })).toHaveAttribute(
      "href",
      "/register",
    );

    const footer = screen.getByRole("contentinfo");
    expect(footer.className).toContain("bg-[#0B0B0B]");
    expect(footer).toHaveTextContent(/Privacy Policy/i);
    expect(footer).toHaveTextContent(/Terms of Service/i);
  });

  it("navigates across all M1 public pages with exactly one h1 per route", async () => {
    const routes: Array<{ path: string; heading: RegExp }> = [
      { path: "/about", heading: /Building a global home for structured learning/i },
      { path: "/how-it-works", heading: /How SkillSphere AI connects learning/i },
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
});
