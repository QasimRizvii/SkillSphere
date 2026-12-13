import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PublicUserDto } from "@skillsphere/shared-types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { AppRoutes } from "@/routes/AppRouter";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import * as adminService from "@/services/adminService";
import * as authService from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

const DEMO_USER: PublicUserDto = {
  id: "65f1f77bcf86cd799439011a",
  fullName: "Amina Rahman",
  email: "amina@example.com",
  capabilities: { learner: true, teacher: false },
  teacherStatus: "none",
  adminRole: "none",
  isEmailVerified: false,
  status: "active",
  headline: "Full-Stack Builder",
  bio: "",
  timezone: "UTC",
  preferredLanguage: "en",
  avatarUrl: null,
  lastLoginAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe("SkillSphere M2 Authentication & Protected Routes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isInitialized: true,
    });
  });

  it("redirects unauthenticated users from protected routes to /login", async () => {
    renderAt("/dashboard");
    expect(await screen.findByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
  });

  it("validates login form and signs user into /dashboard", async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, "loginUser").mockResolvedValue({
      accessToken: "mock-access-token",
      expiresInSeconds: 900,
      user: DEMO_USER,
    });

    renderAt("/login");

    const signInBtn = await screen.findByRole("button", { name: /Sign In/i });
    await user.click(signInBtn);
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);

    await user.type(screen.getByLabelText(/Email address/i), "amina@example.com");
    await user.type(screen.getByLabelText(/^Password/i), "StrongPassword1!");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    expect(
      await screen.findByRole("heading", { name: /Welcome, Amina Rahman/i }),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBe("mock-access-token");
  });

  it("validates registration form and creates account", async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, "registerUser").mockResolvedValue({
      accessToken: "mock-register-token",
      expiresInSeconds: 900,
      user: DEMO_USER,
    });

    renderAt("/register");

    await screen.findByRole("button", { name: /Create Account/i });
    await user.type(screen.getByLabelText(/Full name/i), "Amina Rahman");
    await user.type(screen.getByLabelText(/Email address/i), "amina@example.com");
    await user.type(screen.getByLabelText(/^Password/i), "StrongPassword1!");
    await user.click(screen.getByRole("button", { name: /Create Account/i }));

    expect(
      await screen.findByRole("heading", { name: /Welcome, Amina Rahman/i }),
    ).toBeInTheDocument();
  });

  it("redirects authenticated users away from /login via GuestOnlyRoute and enforces RBAC on ProtectedRoute", async () => {
    useAuthStore.getState().setSession({
      accessToken: "active-token",
      user: DEMO_USER,
    });

    const { unmount } = renderAt("/login");
    expect(
      await screen.findByRole("heading", { name: /Welcome, Amina Rahman/i }),
    ).toBeInTheDocument();
    unmount();

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/admin-secret"]}>
          <Routes>
            <Route
              path="/admin-secret"
              element={
                <ProtectedRoute requireAdmin>
                  <div>Admin Only Panel</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
  });

  it("allows authenticated user to update profile and sign out", async () => {
    const user = userEvent.setup();
    useAuthStore.getState().setSession({
      accessToken: "active-token",
      user: DEMO_USER,
    });

    vi.spyOn(authService, "fetchActiveSessions").mockResolvedValue([
      {
        id: "65f1f77bcf86cd799439022b",
        userAgent: "Mozilla/5.0",
        ipAddress: "127.0.0.1",
        createdAt: new Date().toISOString(),
        lastUsedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        isCurrent: true,
      },
    ]);
    vi.spyOn(authService, "updateUserProfile").mockResolvedValue({
      ...DEMO_USER,
      fullName: "Amina S. Rahman",
    });
    vi.spyOn(authService, "logoutUser").mockResolvedValue();

    renderAt("/profile");

    const nameInput = await screen.findByLabelText(/Full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Amina S. Rahman");
    await user.click(screen.getByRole("button", { name: /Save Profile/i }));

    expect(await screen.findByText(/Profile updated successfully/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Sign Out$/i }));
    expect(await screen.findByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it("renders Student vs Teacher role cards on /login and routes without trusting client role claims", async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(authService, "loginUser").mockResolvedValue({
      accessToken: "learner-token",
      expiresInSeconds: 900,
      user: {
        ...DEMO_USER,
        capabilities: { learner: true, teacher: false },
      },
    });

    renderAt("/login");
    expect(
      await screen.findByRole("radio", { name: /Continue as a Student/i }),
    ).toBeInTheDocument();
    const teacherRadio = screen.getByRole("radio", { name: /Continue as a Teacher/i });
    await user.click(teacherRadio);

    await user.type(screen.getByLabelText(/Email address/i), "amina@skillsphere.test");
    await user.type(screen.getByLabelText(/^Password/i), "StrongPassword123!");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    expect(loginSpy).toHaveBeenCalledWith({
      email: "amina@skillsphere.test",
      password: "StrongPassword123!",
    });
    // Without backend capabilities.teacher === true, selecting Teacher routes to Teacher Application, never Teacher Studio
    expect(
      await screen.findByRole("heading", { name: /Welcome, Amina Rahman/i }),
    ).toBeInTheDocument();
  });

  it("submits role='teacher' on direct teacher registration and routes straight to /teacher/dashboard", async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authService, "registerUser").mockResolvedValue({
      accessToken: "teacher-register-token",
      expiresInSeconds: 900,
      user: {
        ...DEMO_USER,
        fullName: "Prof. Priya Nair",
        email: "priya@skillsphere.test",
        capabilities: { learner: true, teacher: true },
        teacherStatus: "approved",
      },
    });

    renderAt("/register?role=teacher");
    await user.type(await screen.findByLabelText(/Full name/i), "Prof. Priya Nair");
    await user.type(screen.getByLabelText(/Email address/i), "priya@skillsphere.test");
    await user.type(screen.getByLabelText(/^Password/i), "StrongPassword1!");
    await user.click(screen.getByRole("button", { name: /Create Account/i }));

    expect(registerSpy).toHaveBeenCalledWith({
      fullName: "Prof. Priya Nair",
      email: "priya@skillsphere.test",
      password: "StrongPassword1!",
      role: "teacher",
    });
    expect(await screen.findByRole("link", { name: /Create New Course/i })).toBeInTheDocument();
  });

  it("saves regional/language preferences, displays parsed session devices, and confirms Sign Out Other Devices", async () => {
    const user = userEvent.setup();
    useAuthStore.getState().setSession({
      accessToken: "active-token",
      user: { ...DEMO_USER, preferredLanguage: "en", timezone: "UTC" },
    });

    vi.spyOn(authService, "fetchActiveSessions").mockResolvedValue([
      {
        id: "65f1f77bcf86cd799439022b",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36",
        ipAddress: "127.0.0.1",
        createdAt: "2026-12-01T10:00:00.000Z",
        lastUsedAt: "2026-12-01T12:00:00.000Z",
        expiresAt: "2026-12-31T10:00:00.000Z",
        isCurrent: true,
      },
      {
        id: "65f1f77bcf86cd799439022c",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/605.1.15",
        ipAddress: "10.0.0.12",
        createdAt: "2026-11-30T10:00:00.000Z",
        lastUsedAt: "2026-11-30T11:00:00.000Z",
        expiresAt: "2026-12-30T10:00:00.000Z",
        isCurrent: false,
      },
    ]);

    const updateSpy = vi.spyOn(authService, "updateUserProfile").mockResolvedValue({
      ...DEMO_USER,
      timezone: "Asia/Kolkata",
      preferredLanguage: "es",
      themePreference: "dark",
    });
    const revokeOthersSpy = vi.spyOn(authService, "revokeOtherSessions").mockResolvedValue();

    renderAt("/profile");

    expect(await screen.findByText("Chrome on Windows")).toBeInTheDocument();
    expect(screen.getByText("Safari on iOS")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Preferred language/i), "es");
    await user.selectOptions(screen.getByLabelText(/Interface theme/i), "dark");
    await user.click(screen.getByRole("button", { name: /Save Preferences/i }));

    expect(updateSpy).toHaveBeenCalled();
    expect(await screen.findByText(/Configuración de Cuenta/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Sign Out Other Devices/i }));
    await user.click(await screen.findByRole("button", { name: /Confirm Sign Out/i }));

    expect(revokeOthersSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Safari on iOS")).not.toBeInTheDocument();
    expect(screen.getByText("Chrome on Windows")).toBeInTheDocument();
  });

  it("redirects authenticated admin/teacher from /login to their own workspace and enforces /admin 403 roles cleanly", async () => {
    vi.spyOn(adminService, "getAdminOverview").mockResolvedValue({
      users: {
        total: 5,
        students: 3,
        teachers: 1,
        pendingTeacherApps: 0,
        suspended: 0,
        admins: 0,
        superAdmins: 1,
      },
      courses: { total: 1, published: 1, draft: 0, pendingReview: 0, archived: 0 },
      learning: {
        totalEnrollments: 2,
        activeLearners: 2,
        completedEnrollments: 0,
        averageCompletionPercent: 50,
        totalCertificates: 1,
        validCertificates: 1,
        revokedCertificates: 0,
      },
      billing: {
        proSubscriptions: 0,
        freeSubscriptions: 5,
        succeededRevenueByCurrency: { INR: 0 },
        monthlyRevenueByCurrency: { INR: 0 },
        pendingRevenueByCurrency: {},
        refundedRevenueByCurrency: {},
        sandboxPaymentsCount: 0,
      },
      ai: { totalEvents: 0, eventsToday: 0, activeUsers: 0, estimatedCostUsd: 0 },
      support: { openContactSubmissions: 0, newInstitutionalInquiries: 0 },
      charts: {
        rangeDays: 30,
        registrationsByDay: [{ date: "2026-12-01", count: 1 }],
        enrollmentsByDay: [{ date: "2026-12-01", count: 0 }],
        revenueByDay: [{ date: "2026-12-01", amountInr: 0, amountUsd: 0 }],
        aiEventsByDay: [{ date: "2026-12-01", count: 0 }],
      },
      security: {
        failedLogins24h: 0,
        unauthorizedAttempts24h: 0,
        recentAuditLogs: [],
      },
    });

    // 1. Authenticated Super Admin visiting /login goes straight to /admin (not /dashboard)
    useAuthStore.getState().setSession({
      accessToken: "admin-token",
      user: {
        ...DEMO_USER,
        id: "admin-1",
        fullName: "Super Admin User",
        adminRole: "super_admin",
      },
    });
    const adminLoginView = renderAt("/login");
    expect(
      await screen.findByRole("heading", { name: /Platform Executive Overview/i }),
    ).toBeInTheDocument();
    adminLoginView.unmount();

    // 2. Authenticated Teacher visiting /admin gets 403 Unauthorized with Teacher Dashboard CTA & NO login links in Navbar
    useAuthStore.getState().setSession({
      accessToken: "teacher-token",
      user: {
        ...DEMO_USER,
        id: "teacher-1",
        fullName: "Prof. Meera",
        capabilities: { learner: true, teacher: true },
        teacherStatus: "approved",
      },
    });
    const teacherAdminView = renderAt("/admin");
    expect(await screen.findByText(/403 • Unauthorized/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Return to Teacher Dashboard/i })).toHaveAttribute(
      "href",
      "/teacher/dashboard",
    );
    expect(screen.queryByRole("link", { name: /^Log In$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/SkillSphere Secure Sign In/i)).not.toBeInTheDocument();
    teacherAdminView.unmount();

    // 3. Unauthenticated guest visiting /ai-hub sees AI Hub workspace overview instead of forced login screen
    useAuthStore.getState().clearSession();
    renderAt("/ai-hub");
    expect(
      await screen.findByRole("heading", { name: /Meet Your Personal AI Study Companion/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/SkillSphere Secure Sign In/i)).not.toBeInTheDocument();
  });
});
