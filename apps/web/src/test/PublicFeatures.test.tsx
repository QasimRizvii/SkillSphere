import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import { useAuthStore } from "@/store/authStore";

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SkillSphere AI M1 Interactive Features", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isInitialized: true,
    });
  });

  it("filters courses, displays empty state, resets filters, and opens course preview modal", async () => {
    const user = userEvent.setup();
    renderAt("/courses");

    expect(await screen.findByText(/Showing 9 of 9 demo courses/i)).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox", { name: /Search courses/i });
    await user.type(searchInput, "TypeScript");
    expect(screen.getByText(/Showing 1 of 9 demo courses/i)).toBeInTheDocument();
    expect(screen.getByText("Full-Stack TypeScript: React, Express & MongoDB")).toBeInTheDocument();

    // Preview modal
    await user.click(screen.getByRole("button", { name: "Preview" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Sample Syllabus Outline/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /Close Preview/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Empty state + reset
    await user.clear(searchInput);
    await user.type(searchInput, "xyznonexistentcourse");
    expect(screen.getByText(/No courses match those filters/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reset All Filters/i }));
    expect(screen.getByText(/Showing 9 of 9 demo courses/i)).toBeInTheDocument();

    // Loading and Error state previews
    await user.click(screen.getByRole("button", { name: "loading" }));
    expect(screen.getByRole("status")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "error" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Retry/i }));
    expect(screen.getByText(/Showing 9 of 9 demo courses/i)).toBeInTheDocument();
  });

  it("switches between Learner and Educator tracks on How It Works page", async () => {
    const user = userEvent.setup();
    renderAt("/how-it-works");

    expect(await screen.findByRole("heading", { name: "Learner Journey" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /For Teachers/i }));
    expect(
      screen.getByRole("heading", { name: "Teacher & Institution Journey" }),
    ).toBeInTheDocument();
  });

  it("toggles Monthly and Annual pricing on Pricing page with ₹99–149/month target", async () => {
    const user = userEvent.setup();
    renderAt("/pricing");

    expect(await screen.findByText("₹99")).toBeInTheDocument();
    expect(screen.getByText(/Demo \/ Proposed Pricing \(M1\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Monthly/i }));
    expect(screen.getByText("₹149")).toBeInTheDocument();
  });

  it("filters FAQs and toggles accessible accordion items", async () => {
    const user = userEvent.setup();
    renderAt("/faq");

    const firstTrigger = await screen.findByRole("button", { name: /What is SkillSphere AI\?/i });
    expect(firstTrigger).toHaveAttribute("aria-expanded", "true");

    const secondTrigger = screen.getByRole("button", {
      name: /Can I start learning on SkillSphere AI for free\?/i,
    });
    expect(secondTrigger).toHaveAttribute("aria-expanded", "false");
    await user.click(secondTrigger);
    expect(secondTrigger).toHaveAttribute("aria-expanded", "true");
    expect(firstTrigger).toHaveAttribute("aria-expanded", "false");
  });

  it("validates Contact form fields and displays preview confirmation", async () => {
    const user = userEvent.setup();
    renderAt("/contact");

    const submitButton = await screen.findByRole("button", { name: /Validate Inquiry/i });
    await user.click(submitButton);
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3);

    await user.type(screen.getByLabelText(/Full name/i), "Amina Rahman");
    await user.type(screen.getByLabelText(/Email address/i), "amina@example.com");
    await user.type(
      screen.getByLabelText(/How can we help\?/i),
      "Interested in launching an engineering cohort on SkillSphere AI.",
    );

    await user.click(screen.getByRole("button", { name: /Validate Inquiry/i }));
    expect(screen.getByText(/Preview Check Passed \(Not Sent\)/i)).toBeInTheDocument();
    expect(screen.getByText(/No message was sent or stored/i)).toBeInTheDocument();
  });
});
