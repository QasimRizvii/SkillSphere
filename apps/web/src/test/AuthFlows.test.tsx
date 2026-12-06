import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PublicUserDto } from "@skillsphere/shared-types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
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
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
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
      await screen.findByRole("heading", { name: /Teach on SkillSphere/i }),
    ).toBeInTheDocument();
  });
});
