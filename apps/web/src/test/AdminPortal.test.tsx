import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ALL_ADMIN_PERMISSIONS, type PublicUserDto } from "@skillsphere/shared-types";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as adminService from "@/services/adminService";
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

function makeAdminUser(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "admin-1",
    fullName: "Primary Super Admin",
    email: "admin@skillsphere.test",
    capabilities: { learner: true, teacher: true },
    teacherStatus: "approved",
    adminRole: "super_admin",
    adminPermissions: [...ALL_ADMIN_PERMISSIONS],
    subscriptionTier: "pro",
    isEmailVerified: true,
    status: "active",
    headline: "Super Admin",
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

describe("Centralized SkillSphere Admin Panel UI", () => {
  beforeEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.spyOn(adminService, "getPublicPlatformConfig").mockResolvedValue({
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
      featureFlags: [],
    });
  });

  it("blocks students, restricts scoped admins to allowed sidebar modules, and renders KPIs, feature flags & audit logs for Super Admin", async () => {
    const user = userEvent.setup();

    // 1. Plain student denied
    useAuthStore.setState({
      accessToken: "student-token",
      user: makeAdminUser({ adminRole: "none", adminPermissions: [] }),
      isInitialized: true,
    });
    renderAt("/admin");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    // 2. Scoped Admin without security:manage or settings:manage sees only permitted sidebar modules
    const mockOverview = {
      users: {
        total: 42,
        students: 35,
        teachers: 5,
        pendingTeacherApps: 1,
        suspended: 1,
        admins: 1,
        superAdmins: 1,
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
        monthlyRevenueByCurrency: { INR: 4950 },
        pendingRevenueByCurrency: {},
        refundedRevenueByCurrency: {},
        sandboxPaymentsCount: 4,
      },
      ai: { totalEvents: 210, eventsToday: 12, activeUsers: 18, estimatedCostUsd: 0.14 },
      support: { openContactSubmissions: 2, newInstitutionalInquiries: 1 },
      charts: {
        rangeDays: 30,
        registrationsByDay: [{ date: "2026-12-01", count: 4 }],
        enrollmentsByDay: [{ date: "2026-12-01", count: 6 }],
        revenueByDay: [{ date: "2026-12-01", amountInr: 499, amountUsd: 0 }],
        aiEventsByDay: [{ date: "2026-12-01", count: 12 }],
      },
      security: {
        failedLogins24h: 3,
        unauthorizedAttempts24h: 1,
        recentAuditLogs: [],
      },
    };
    vi.spyOn(adminService, "getAdminOverview").mockResolvedValue(mockOverview);

    useAuthStore.setState({
      accessToken: "scoped-admin-token",
      user: makeAdminUser({
        adminRole: "admin",
        adminPermissions: ["analytics:read", "courses:manage"],
      }),
      isInitialized: true,
    });
    renderAt("/admin");
    expect(await screen.findByText(/Avg 64% progress/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Platform Settings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Security & Admins/i })).not.toBeInTheDocument();
    cleanup();

    // 3. Super Admin accesses full centralized Admin Panel modules
    useAuthStore.setState({
      accessToken: "super-admin-token",
      user: makeAdminUser(),
      isInitialized: true,
    });

    vi.spyOn(adminService, "listFeatureFlags").mockResolvedValue([
      {
        id: "flag-1",
        key: "ai_hub",
        name: "AI Study Companion & Hub",
        description: "Controls AI Tutor and Roadmap tools.",
        enabled: true,
        rolloutPercent: 100,
        allowedRoles: ["all"],
        scheduledStartAt: null,
        scheduledEndAt: null,
        settings: {},
        updatedByEmail: null,
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.spyOn(adminService, "listAdminUsers").mockResolvedValue({
      items: [],
      pagination: {
        page: 1,
        limit: 30,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    vi.spyOn(adminService, "listAdminAuditLogs").mockResolvedValue({
      items: [
        {
          id: "audit-1",
          actorId: "admin-1",
          actorEmail: "admin@skillsphere.test",
          actorRole: "super_admin",
          action: "admin.login",
          targetType: "session",
          targetId: "admin@skillsphere.test",
          status: "success",
          ipAddress: "127.0.0.1",
          userAgent: "vitest",
          metadata: {},
          createdAt: new Date().toISOString(),
        },
      ],
      pagination: {
        page: 1,
        limit: 40,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderAt("/admin");
    expect(await screen.findByText(/Registered Students/i)).toBeInTheDocument();

    // Navigate to Feature Flags module
    await user.click(screen.getByRole("button", { name: /Feature Flags/i }));
    expect(await screen.findByText(/AI Study Companion & Hub/i)).toBeInTheDocument();

    // Navigate to Security & Admins module
    await user.click(screen.getByRole("button", { name: /Security & Admins/i }));
    expect(await screen.findByText(/admin\.login/i)).toBeInTheDocument();
  });
});
