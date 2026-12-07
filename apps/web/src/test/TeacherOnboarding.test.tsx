import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  PublicUserDto,
  TeacherApplicationDto,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as adminService from "@/services/adminService";
import * as teacherService from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";

function makeUser(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "65f1f77bcf86cd799439011a",
    fullName: "Amina Rahman",
    email: "amina@example.com",
    capabilities: { learner: true, teacher: false },
    teacherStatus: "none",
    adminRole: "none",
    isEmailVerified: true,
    status: "active",
    headline: "Full-Stack Builder",
    bio: "",
    timezone: "UTC",
    preferredLanguage: "en",
    avatarUrl: null,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeApplication(overrides: Partial<TeacherApplicationDto> = {}): TeacherApplicationDto {
  const now = new Date().toISOString();
  return {
    id: "65f1f77bcf86cd7994390999",
    userId: "65f1f77bcf86cd799439011a",
    applicantName: "Amina Rahman",
    applicantEmail: "amina@example.com",
    status: "draft",
    headline: "Senior TypeScript & Cloud Instructor",
    bio: "Helping software engineers build scalable cloud applications with clear mental models.",
    expertiseAreas: ["TypeScript", "Cloud"],
    languages: ["English"],
    yearsOfExperience: 6,
    qualifications: [{ title: "B.Tech CS", institution: "NIT", year: 2018 }],
    experience: [],
    portfolioUrl: null,
    linkedinUrl: null,
    documents: [
      {
        documentId: "doc-1",
        originalName: "degree.pdf",
        mimeType: "application/pdf",
        sizeBytes: 24576,
        documentType: "degree",
        uploadedAt: now,
      },
    ],
    submittedAt: null,
    reviewedAt: null,
    reviewedBy: null,
    reviewNotes: "",
    rejectionReason: "",
    decisionHistory: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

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

describe("SkillSphere M3 Teacher Onboarding & Admin Review UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeUser(),
      isInitialized: true,
    });
  });

  it("blocks unverified learners from submitting and shows email verification warning", async () => {
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeUser({ isEmailVerified: false }),
      isInitialized: true,
    });
    vi.spyOn(teacherService, "getMyTeacherApplication").mockResolvedValue({
      application: null,
      teacherProfile: null,
    });

    renderAt("/teach/apply");

    expect(await screen.findByText(/Email Verification Required/i)).toBeInTheDocument();
    expect(await screen.findByLabelText(/Professional Headline/i)).toBeDisabled();
  });

  it("allows verified learner to save draft teacher application", async () => {
    const user = userEvent.setup();
    vi.spyOn(teacherService, "getMyTeacherApplication").mockResolvedValue({
      application: null,
      teacherProfile: null,
    });
    const savedApp = makeApplication();
    const upsertSpy = vi
      .spyOn(teacherService, "upsertMyTeacherApplication")
      .mockResolvedValue(savedApp);

    renderAt("/teach/apply");

    const headlineInput = await screen.findByLabelText(/Professional Headline/i);
    await user.type(headlineInput, "Senior TypeScript & Cloud Instructor");
    await user.type(
      screen.getByLabelText(/Educator Bio/i),
      "Helping software engineers build scalable cloud applications with clear mental models.",
    );
    await user.type(screen.getByLabelText(/Areas of Expertise/i), "TypeScript, Cloud");
    await user.type(screen.getByLabelText(/Degree \/ Credential/i), "B.Tech CS");
    await user.type(screen.getByLabelText(/Institution/i), "NIT");

    await user.click(screen.getByRole("button", { name: /Save Draft/i }));

    expect(await screen.findByText(/Application draft saved/i)).toBeInTheDocument();
    expect(upsertSpy).toHaveBeenCalledTimes(1);
  });

  it("locks application fields when status is submitted", async () => {
    vi.spyOn(teacherService, "getMyTeacherApplication").mockResolvedValue({
      application: makeApplication({ status: "submitted", submittedAt: new Date().toISOString() }),
      teacherProfile: null,
    });

    renderAt("/teach/apply");

    expect(await screen.findByText(/Submitted/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Professional Headline/i)).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Save Draft/i })).not.toBeInTheDocument();
  });

  it("guards /teacher/dashboard by teacher capability and displays verified profile when approved", async () => {
    renderAt("/teacher/dashboard");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    const profile: TeacherProfileDto = {
      id: "profile-1",
      userId: "65f1f77bcf86cd799439011a",
      displayName: "Amina Rahman",
      headline: "Senior TypeScript & Cloud Instructor",
      bio: "Experienced systems educator.",
      expertiseAreas: ["TypeScript", "Cloud"],
      languages: ["English"],
      qualificationsSummary: "B.Tech CS (NIT, 2018)",
      isVerifiedEducator: true,
      approvedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeUser({ capabilities: { learner: true, teacher: true }, teacherStatus: "approved" }),
      isInitialized: true,
    });
    vi.spyOn(teacherService, "getMyTeacherProfile").mockResolvedValue(profile);

    renderAt("/teacher/dashboard");
    expect(await screen.findByText(/^Verified Educator$/i)).toBeInTheDocument();
    expect(screen.getByText(/Senior TypeScript & Cloud Instructor/i)).toBeInTheDocument();
  });

  it("guards /admin/teacher-applications and allows admins to approve submitted applications", async () => {
    const user = userEvent.setup();
    renderAt("/admin/teacher-applications");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    const submittedApp = makeApplication({ status: "submitted" });
    const approvedApp = makeApplication({ status: "approved", reviewNotes: "Verified." });

    useAuthStore.setState({
      accessToken: "admin-token",
      user: makeUser({ adminRole: "super_admin", email: "admin@skillsphere.ai" }),
      isInitialized: true,
    });

    vi.spyOn(adminService, "listAdminTeachers").mockResolvedValue([]);
    vi.spyOn(teacherService, "listAdminTeacherApplications").mockResolvedValue({
      items: [submittedApp],
      pagination: {
        page: 1,
        limit: 15,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    const reviewSpy = vi
      .spyOn(teacherService, "reviewAdminTeacherApplication")
      .mockResolvedValue({ application: approvedApp, teacherProfile: null });

    renderAt("/admin/teacher-applications");

    expect(await screen.findByRole("heading", { name: /Teachers & Splits/i })).toBeInTheDocument();
    expect(await screen.findByText(/degree\.pdf/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Reviewer Note/i), "Credentials verified.");
    await user.click(screen.getByRole("button", { name: /^Approve$/i }));

    expect(reviewSpy).toHaveBeenCalledWith(submittedApp.id, {
      action: "approve",
      notes: "Credentials verified.",
    });
    expect(await screen.findByText(/Application approve recorded\./i)).toBeInTheDocument();
  });
});
