import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { CategoryDto, CourseDetailDto, PublicUserDto } from "@skillsphere/shared-types";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as adminService from "@/services/adminService";
import * as communityService from "@/services/communityService";
import * as courseService from "@/services/courseService";
import * as learningService from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";

function makeUser(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "user-1",
    fullName: "Prof. Kavya Rao",
    email: "kavya@example.com",
    capabilities: { learner: true, teacher: false },
    teacherStatus: "none",
    adminRole: "none",
    isEmailVerified: true,
    status: "active",
    headline: "Educator",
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

const SAMPLE_CATEGORY: CategoryDto = {
  id: "cat-ai",
  name: "AI Engineering",
  slug: "ai-engineering",
  description: "Applied AI systems and tooling.",
  icon: "Brain",
  isActive: true,
  displayOrder: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const SAMPLE_DETAIL: CourseDetailDto = {
  id: "course-1",
  teacherId: "user-1",
  teacherProfileId: "tp-1",
  instructor: {
    userId: "user-1",
    displayName: "Prof. Kavya Rao",
    headline: "Principal AI Architect",
    expertiseAreas: ["RAG", "LLMs"],
    isVerifiedEducator: true,
  },
  title: "Applied RAG Systems",
  slug: "applied-rag-systems",
  subtitle: "Design retrieval pipelines that perform accurately in production.",
  description:
    "Comprehensive hands-on course teaching vector indexing, reranking, evaluation harnesses, and latency tuning.",
  categoryId: "cat-ai",
  categoryName: "AI Engineering",
  categorySlug: "ai-engineering",
  level: "intermediate",
  language: "English",
  thumbnailUrl: null,
  promoVideoMeta: null,
  pricing: { isFree: false, amount: 149, currency: "INR" },
  learningOutcomes: ["Build production retrieval pipelines"],
  prerequisites: ["Basic Python"],
  tags: ["RAG", "AI"],
  sections: [
    {
      sectionId: "sec-1",
      title: "Module 1: Architecture",
      description: "",
      order: 0,
      lessons: [
        {
          lessonId: "les-1",
          title: "Welcome & Course Blueprint",
          description: "",
          type: "video",
          durationMinutes: 8,
          isFreePreview: true,
          mediaAssetKey: "preview.mp4",
          order: 0,
        },
        {
          lessonId: "les-2",
          title: "Chunking & Embedding Tradeoffs",
          description: "",
          type: "video",
          durationMinutes: 20,
          isFreePreview: false,
          mediaAssetKey: null,
          order: 1,
        },
      ],
    },
  ],
  totalDurationMinutes: 28,
  totalLessons: 2,
  status: "published",
  ratingAverage: 4.9,
  ratingCount: 12,
  enrollmentCount: 84,
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  reviewSummary: {
    ratingAverage: 4.9,
    ratingCount: 12,
    recentReviews: [],
  },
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

describe("SkillSphere M4 Marketplace, Authoring Studio & Admin Moderation UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: "token",
      user: makeUser(),
      isInitialized: true,
    });
  });

  it("renders course detail outline, free-preview affordance, and submits a content report", async () => {
    const user = userEvent.setup();
    vi.spyOn(courseService, "getPublicCourseDetail").mockResolvedValue(SAMPLE_DETAIL);
    vi.spyOn(learningService, "fetchLessonMediaBlob").mockResolvedValue({
      blob: new Blob(["mock-video"], { type: "video/mp4" }),
      mimeType: "video/mp4",
    });
    const reportSpy = vi.spyOn(courseService, "reportCourse").mockResolvedValue({
      id: "rep-1",
      courseId: "course-1",
      reporterId: "user-1",
      reason: "broken_media",
      details: "Sample video captions were out of sync in lesson 1.",
      status: "open",
      resolvedBy: null,
      resolutionNotes: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    renderAt("/courses/applied-rag-systems");

    expect(await screen.findByRole("heading", { name: "Applied RAG Systems" })).toBeInTheDocument();
    expect(screen.getByText("Welcome & Course Blueprint")).toBeInTheDocument();
    expect(screen.getByText("Chunking & Embedding Tradeoffs")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Free Preview/i }));
    expect(
      await screen.findByText(/Free Preview: Welcome & Course Blueprint/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Close$/i }));

    await user.click(screen.getByRole("button", { name: /Report Course Content/i }));
    await user.type(
      screen.getByLabelText(/Details/i),
      "Sample video captions were out of sync in lesson 1.",
    );
    await user.click(screen.getByRole("button", { name: /Submit Report/i }));

    expect(reportSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/queued for administrator review/i)).toBeInTheDocument();
  });

  it("guards teacher course editor and lets approved teachers create, build curriculum, and submit", async () => {
    const user = userEvent.setup();
    renderAt("/teacher/courses/new");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    useAuthStore.setState({
      accessToken: "teacher-token",
      user: makeUser({ capabilities: { learner: true, teacher: true }, teacherStatus: "approved" }),
      isInitialized: true,
    });

    const draftCourse: CourseDetailDto = {
      ...SAMPLE_DETAIL,
      pricing: { isFree: false, amount: 2499.5, discountPercent: 0, currency: "INR" },
      status: "draft",
      sections: [],
      totalLessons: 0,
      totalDurationMinutes: 0,
    };
    const withCurriculum: CourseDetailDto = {
      ...SAMPLE_DETAIL,
      status: "draft",
    };
    const submittedCourse: CourseDetailDto = {
      ...SAMPLE_DETAIL,
      status: "pending_review",
    };

    vi.spyOn(courseService, "listPublicCategories").mockResolvedValue([SAMPLE_CATEGORY]);
    vi.spyOn(courseService, "getTeacherCourseDetail").mockResolvedValue(draftCourse);
    const createSpy = vi.spyOn(courseService, "createTeacherCourse").mockResolvedValue(draftCourse);
    const updateCourseSpy = vi
      .spyOn(courseService, "updateTeacherCourse")
      .mockResolvedValue(draftCourse);
    const currSpy = vi
      .spyOn(courseService, "updateTeacherCurriculum")
      .mockResolvedValue(withCurriculum);
    const submitSpy = vi
      .spyOn(courseService, "submitTeacherCourse")
      .mockResolvedValue(submittedCourse);

    renderAt("/teacher/courses/new");

    await user.type(await screen.findByLabelText(/Course Title/i), "Applied RAG Systems");
    expect(screen.queryByLabelText(/Difficulty Level/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Prerequisites/i)).not.toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/Course Subtitle/i),
      "Design retrieval pipelines that perform accurately in production.",
    );
    await user.type(
      screen.getByLabelText(/Full Course Description/i),
      "Comprehensive hands-on course teaching vector indexing, reranking, and evaluation harnesses.",
    );

    // Step 2: Pricing — verify Free/Paid cards, decimal entry, and step state preservation
    await user.click(screen.getByRole("button", { name: /Next: Pricing/i }));
    await user.click(screen.getByRole("radio", { name: /Paid Course/i }));
    const priceInput = screen.getByLabelText(/Course Price Amount/i) as HTMLInputElement;
    expect(priceInput.value).toBe("");
    await user.type(priceInput, "1499");
    expect(priceInput.value).toBe("1499");
    await user.clear(priceInput);
    expect(priceInput.value).toBe("");
    await user.type(priceInput, "2499.50");
    expect(priceInput.value).toBe("2499.50");

    // Step 3: Thumbnail -> Step 4: Curriculum -> Back -> price preserved
    await user.click(screen.getByRole("button", { name: /Next: Thumbnail/i }));
    await user.click(screen.getByRole("button", { name: /Previous: Pricing/i }));
    expect((screen.getByLabelText(/Course Price Amount/i) as HTMLInputElement).value).toBe(
      "2499.50",
    );

    await user.click(screen.getByRole("button", { name: /^Save Draft$/i }));

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy.mock.calls[0]?.[0]?.pricing.amount).toBe(2499.5);
    expect(await screen.findByText(/Course draft created/i)).toBeInTheDocument();

    // Switch to Curriculum tab & save
    await user.click(screen.getByRole("tab", { name: /4\. Curriculum/i }));
    await user.click(screen.getByRole("button", { name: /Save Draft & Curriculum/i }));
    expect(updateCourseSpy).toHaveBeenCalledTimes(1);
    expect(currSpy).toHaveBeenCalledTimes(1);

    // Submit for review
    await user.click(screen.getByRole("button", { name: /Submit Course for Review/i }));
    expect(submitSpy).toHaveBeenCalledWith("course-1");
    expect(await screen.findByText(/submitted to administrators/i)).toBeInTheDocument();
  });

  it("guards /admin/courses and lets admins moderate courses and create categories", async () => {
    const user = userEvent.setup();
    renderAt("/admin/courses");
    expect(await screen.findByRole("heading", { name: /Access Restricted/i })).toBeInTheDocument();
    cleanup();

    useAuthStore.setState({
      accessToken: "admin-token",
      user: makeUser({ adminRole: "super_admin" }),
      isInitialized: true,
    });

    const pendingCourse: CourseDetailDto = { ...SAMPLE_DETAIL, status: "pending_review" };
    const publishedCourse: CourseDetailDto = { ...SAMPLE_DETAIL, status: "published" };

    vi.spyOn(adminService, "listAdminStudioCourses").mockResolvedValue({
      items: [pendingCourse],
      pagination: {
        page: 1,
        limit: 25,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    vi.spyOn(courseService, "listAdminCourseReports").mockResolvedValue({
      items: [],
      pagination: {
        page: 1,
        limit: 20,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    vi.spyOn(communityService, "listAdminCommunityReports").mockResolvedValue([]);
    const moderateSpy = vi
      .spyOn(courseService, "moderateAdminCourse")
      .mockResolvedValue(publishedCourse);
    vi.spyOn(courseService, "listAdminCategories").mockResolvedValue([SAMPLE_CATEGORY]);
    const createCatSpy = vi
      .spyOn(courseService, "createAdminCategory")
      .mockResolvedValue({ ...SAMPLE_CATEGORY, id: "cat-cloud", name: "Cloud & DevOps" });

    renderAt("/admin/courses");

    expect(await screen.findByText("Applied RAG Systems")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Approve$/i }));
    expect(moderateSpy).toHaveBeenCalledWith("course-1", { action: "publish", notes: "" });

    // Categories sub-tab
    await user.click(screen.getByRole("button", { name: /Course Categories/i }));
    await user.type(await screen.findByLabelText(/Category Name/i), "Cloud & DevOps");
    await user.type(
      screen.getByLabelText(/Category Description/i),
      "Containers, Kubernetes, and observability.",
    );
    await user.click(screen.getByRole("button", { name: /Create Category/i }));
    expect(createCatSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Course category created\./i)).toBeInTheDocument();
  });
});
