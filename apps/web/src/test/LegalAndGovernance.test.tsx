import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";

function renderRoute(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SkillSphere AI M9 Legal, Governance & Institutional Pages", () => {
  it("renders all legal, copyright, teacher agreement, refund, privacy, and institutional routes cleanly", async () => {
    const cases = [
      { path: "/terms", heading: /Terms of Service/i },
      { path: "/privacy", heading: /Privacy Policy/i },
      { path: "/refund-policy", heading: /Refund & Cancellation Policy/i },
      { path: "/teacher-agreement", heading: /Instructor Terms & Revenue Share Policy/i },
      { path: "/copyright-policy", heading: /Copyright & DMCA \/ Content Reporting Policy/i },
      {
        path: "/institutional",
        heading: /Empower entire campuses and cohorts with structured AI learning/i,
      },
    ];

    for (const item of cases) {
      const { unmount } = renderRoute(item.path);
      expect(await screen.findByRole("heading", { name: item.heading })).toBeInTheDocument();
      unmount();
    }
  });
});
