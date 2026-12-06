import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PublicUserDto } from "@skillsphere/shared-types";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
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

function makeOwnerUser(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "owner-1",
    fullName: "Platform Founder",
    email: "founder@skillsphere.test",
    capabilities: { learner: true, teacher: true },
    teacherStatus: "approved",
    adminRole: "owner",
    subscriptionTier: "pro",
    isEmailVerified: true,
    status: "active",
    headline: "Founder",
    bio: "",
    timezone: "UTC",
    preferredLanguage: "en",
    avatarUrl: null,
    mfaEnabled: true,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("SkillSphere Owner Control Center UI", () => {
  beforeEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.spyOn(ownerService, "getPublicPlatformConfig").mockResolvedValue({
      settings: {
        siteName: "SkillSphere",
        tagline: "Learn • Practice • Grow",
        supportEmail: "support@skillsphere.test",
        maintenanceMode: false,
        maintenanceMessage: "",
        allowRegistration: true,
        allowTeacherApplications: true,
        freeDailyAiLimit: 10,
        proDailyAiLimit: 60,
        updatedAt: new Date().toISOString(),
      },
      cms: {
        heroEyebrow: "AI Learning",
        heroTitle: "Learn • Practice • Grow",
        heroSubtitle: "Structured learning platform",
        heroPrimaryCtaLabel: "Explore Courses",
        heroSecondaryCtaLabel: "Start Learning Free",
        noticeBannerEnabled: false,
        noticeBannerText: "",
        pricingNote: "Starter access is free.",
        footerTagline: "Learn with vetted educators.",
        faqItems: [],
      },
    });
  });

  it("blocks regular students from /owner and renders overview KPIs, courses, and audit logs for Owner", async () => {
    const user = userEvent.setup();
    useAuthStore.setState({
      accessToken: "student-token",
      user: makeOwnerUser({ adminRole: "none" }),
      isInitialized: true,
    });
    renderAt("/owner");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    // Regular admins are also blocked from /owner UI route (Owner-only portal)
    useAuthStore.setState({
      accessToken: "admin-token",
      user: makeOwnerUser({ adminRole: "admin" }),
      isInitialized: true,
    });
    renderAt("/owner");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    useAuthStore.setState({
      accessToken: "owner-token",
      user: makeOwnerUser(),
      isInitialized: true,
    });
    vi.spyOn(ownerService, "getOwnerOverview").mockResolvedValue({
      users: {
        total: 42,
        students: 35,
        teachers: 5,
        pendingTeacherApps: 1,
        suspended: 1,
        admins: 1,
        owners: 1,
      },
      courses: { total: 8, published: 6, draft: 1, pendingReview: 1, archived: 0 },
      learning: {
        totalEnrollments: 120,
        activeLearners: 30,
        completedEnrollments: 40,
        averageCompletionPercent: 64,
        totalCertificates: 38,
        validCertificates: 37,
        revokedCertificates: 1,
      },
      billing: {
        proSubscriptions: 9,
        freeSubscriptions: 33,
        succeededRevenueByCurrency: { INR: 9900 },
        pendingRevenueByCurrency: {},
        refundedRevenueByCurrency: {},
        sandboxPaymentsCount: 4,
      },
      ai: { totalEvents: 210, activeUsers: 18, estimatedCostUsd: 0.14 },
      support: { openContactSubmissions: 2, newInstitutionalInquiries: 1 },
      security: {
        failedLogins24h: 3,
        unauthorizedAttempts24h: 1,
        recentAuditLogs: [
          {
            id: "audit-1",
            actorId: "owner-1",
            actorEmail: "founder@skillsphere.test",
            actorRole: "owner",
            action: "owner.login",
            targetType: "session",
            targetId: "founder@skillsphere.test",
            status: "success",
            ipAddress: "127.0.0.1",
            userAgent: "vitest",
            metadata: {},
            createdAt: new Date().toISOString(),
          },
        ],
      },
    });
    vi.spyOn(ownerService, "listOwnerAuditLogs").mockResolvedValue({
      items: [
        {
          id: "audit-1",
          actorId: "owner-1",
          actorEmail: "founder@skillsphere.test",
          actorRole: "owner",
          action: "owner.login",
          targetType: "session",
          targetId: "founder@skillsphere.test",
          status: "success",
          ipAddress: "127.0.0.1",
          userAgent: "vitest",
          metadata: {},
          createdAt: new Date().toISOString(),
        },
      ],
      pagination: {
        page: 1,
        limit: 50,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderAt("/owner");
    expect(
      await screen.findByRole("heading", { name: /SkillSphere Control Center/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("64% avg")).toBeInTheDocument();
    expect(screen.getByText(/owner\.login/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Audit Logs/i }));
    expect(await screen.findByText(/127\.0\.0\.1/)).toBeInTheDocument();
  });
});
