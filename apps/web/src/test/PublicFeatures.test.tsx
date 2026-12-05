import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as courseService from "@/services/courseService";
import * as ownerService from "@/services/ownerService";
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

describe("SkillSphere M1 Interactive Features", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isInitialized: true,
    });
  });

  it("queries live published courses, filters by search, and displays empty state + reset", async () => {
    const user = userEvent.setup();
    vi.spyOn(courseService, "listPublicCategories").mockResolvedValue([
      {
        id: "cat-1",
        name: "Full-Stack Web",
        slug: "full-stack-web",
        description: "Modern web engineering",
        icon: "Code2",
        isActive: true,
        displayOrder: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.spyOn(courseService, "listPublicCourses").mockImplementation(async (query) => {
      const all = [
        {
          id: "course-1",
          teacherId: "t-1",
          teacherProfileId: "tp-1",
          instructor: {
            userId: "t-1",
            displayName: "Amina Rahman",
            headline: "Staff Engineer",
            expertiseAreas: ["TypeScript"],
            isVerifiedEducator: true,
          },
          title: "Full-Stack TypeScript: React, Express & MongoDB",
          slug: "full-stack-typescript",
          subtitle: "Production TypeScript monorepo patterns.",
          categoryId: "cat-1",
          categoryName: "Full-Stack Web",
          categorySlug: "full-stack-web",
          level: "intermediate" as const,
          language: "English",
          thumbnailUrl: null,
          pricing: { isFree: false, amount: 499, currency: "INR" as const },
          tags: ["TypeScript", "MongoDB"],
          totalDurationMinutes: 180,
          totalLessons: 12,
          status: "published" as const,
          ratingAverage: 4.8,
          ratingCount: 15,
          enrollmentCount: 120,
          publishedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
      const q = (query?.q ?? "").toLowerCase();
      const filtered = q ? all.filter((c) => c.title.toLowerCase().includes(q)) : all;
      return {
        items: filtered,
        pagination: {
          page: 1,
          limit: 9,
          totalItems: filtered.length,
          totalPages: filtered.length ? 1 : 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    });

    renderAt("/courses");

    expect(
      await screen.findByText("Full-Stack TypeScript: React, Express & MongoDB"),
    ).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox", { name: /Search courses/i });
    await user.type(searchInput, "xyznonexistentcourse");
    expect(
      await screen.findByText(/No published courses match those filters/i),
    ).toBeInTheDocument();
    const resetButtons = screen.getAllByRole("button", { name: /Reset Filters/i });
    await user.click(resetButtons[0]!);
    expect(
      await screen.findByText("Full-Stack TypeScript: React, Express & MongoDB"),
    ).toBeInTheDocument();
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
    expect(screen.getByText(/Sandbox Checkout Mode/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Monthly/i }));
    expect(screen.getByText("₹149")).toBeInTheDocument();
  });

  it("filters FAQs and toggles accessible accordion items", async () => {
    const user = userEvent.setup();
    renderAt("/faq");

    const firstTrigger = await screen.findByRole("button", { name: /What is SkillSphere\?/i });
    expect(firstTrigger).toHaveAttribute("aria-expanded", "true");

    const secondTrigger = screen.getByRole("button", {
      name: /Can I start learning on SkillSphere for free\?/i,
    });
    expect(secondTrigger).toHaveAttribute("aria-expanded", "false");
    await user.click(secondTrigger);
    expect(secondTrigger).toHaveAttribute("aria-expanded", "true");
    expect(firstTrigger).toHaveAttribute("aria-expanded", "false");
  });

  it("validates Contact form fields and persists submitted inquiries", async () => {
    const user = userEvent.setup();
    const contactSpy = vi.spyOn(ownerService, "submitContactForm").mockResolvedValue({
      id: "contact-1",
      fullName: "Amina Rahman",
      email: "amina@example.com",
      category: "general",
      subject: "GENERAL Support Inquiry",
      message: "Interested in launching an engineering cohort on SkillSphere.",
      status: "open",
      resolutionNotes: "",
      resolvedBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    renderAt("/contact");

    const submitButton = await screen.findByRole("button", { name: /Send Inquiry/i });
    await user.click(submitButton);
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(3);

    await user.type(screen.getByLabelText(/Full name/i), "Amina Rahman");
    await user.type(screen.getByLabelText(/Email address/i), "amina@example.com");
    await user.type(
      screen.getByLabelText(/How can we help\?/i),
      "Interested in launching an engineering cohort on SkillSphere.",
    );

    await user.click(screen.getByRole("button", { name: /Send Inquiry/i }));
    expect(contactSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Message Received/i)).toBeInTheDocument();
  });
});
