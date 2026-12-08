import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  AssessmentDto,
  CertificateDto,
  CourseDetailDto,
  EnrollmentDto,
  PublicUserDto,
} from "@skillsphere/shared-types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as courseService from "@/services/courseService";
import * as learningService from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";

function makeLearner(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "learner-1",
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

const SAMPLE_COURSE: CourseDetailDto = {
  id: "course-1",
  teacherId: "teacher-1",
  teacherProfileId: "tp-1",
  instructor: {
    userId: "teacher-1",
    displayName: "Prof. Kavya Rao",
    headline: "Staff Systems Engineer",
    expertiseAreas: ["TypeScript"],
    isVerifiedEducator: true,
  },
  title: "TypeScript Systems",
  slug: "typescript-systems",
  subtitle: "Build clean APIs and frontends.",
  description: "Full course description exceeding thirty characters for validation.",
  categoryId: "cat-1",
  categoryName: "Engineering",
  categorySlug: "engineering",
  level: "intermediate",
  language: "English",
  thumbnailUrl: null,
  promoVideoMeta: null,
  pricing: { isFree: true, amount: 0, currency: "INR" },
  learningOutcomes: ["Master TypeScript architecture"],
  prerequisites: [],
  tags: ["TypeScript"],
  sections: [
    {
      sectionId: "sec-1",
      title: "Module 1",
      description: "",
      order: 0,
      lessons: [
        {
          lessonId: "les-1",
          title: "Architecture Video",
          description: "Overview video.",
          type: "video",
          durationMinutes: 10,
          isFreePreview: true,
          mediaAssetKey: null,
          order: 0,
        },
        {
          lessonId: "les-2",
          title: "Module Quiz",
          description: "",
          type: "quiz",
          durationMinutes: 5,
          isFreePreview: false,
          mediaAssetKey: null,
          order: 1,
        },
      ],
    },
  ],
  totalDurationMinutes: 15,
  totalLessons: 2,
  status: "published",
  ratingAverage: 5,
  ratingCount: 2,
  enrollmentCount: 10,
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  reviewSummary: { ratingAverage: 5, ratingCount: 2, recentReviews: [] },
};

const ACTIVE_ENROLLMENT: EnrollmentDto = {
  id: "enr-1",
  userId: "learner-1",
  courseId: "course-1",
  courseTitle: "TypeScript Systems",
  courseSlug: "typescript-systems",
  status: "active",
  enrolledAt: new Date().toISOString(),
  lastAccessedAt: new Date().toISOString(),
  lastLessonId: "les-1",
  progressPercent: 50,
  completedLessonsCount: 1,
  totalLessonsSnapshot: 2,
  completedAt: null,
  certificateId: null,
  certificateNumber: null,
};

const SAMPLE_CERT: CertificateDto = {
  id: "cert-1",
  certificateNumber: "SS-2026-AABB1122",
  userId: "learner-1",
  courseId: "course-1",
  courseSlug: "typescript-systems",
  enrollmentId: "enr-1",
  learnerNameSnapshot: "Amina Rahman",
  courseTitleSnapshot: "TypeScript Systems",
  instructorNameSnapshot: "Prof. Kavya Rao",
  issuedAt: new Date().toISOString(),
  isValid: true,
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

describe("SkillSphere M5 LMS: Dashboard, Player, Quizzes & Certificates UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeLearner(),
      isInitialized: true,
    });
  });

  it("renders learner dashboard tabs for In Progress, Completed, and Certificates", async () => {
    const user = userEvent.setup();
    vi.spyOn(learningService, "listMyEnrollments").mockResolvedValue([
      ACTIVE_ENROLLMENT,
      {
        ...ACTIVE_ENROLLMENT,
        id: "enr-2",
        courseId: "course-2",
        courseTitle: "Completed Course",
        courseSlug: "completed-course",
        status: "completed",
        progressPercent: 100,
        completedLessonsCount: 4,
        totalLessonsSnapshot: 4,
        certificateId: "cert-1",
        certificateNumber: "SS-2026-AABB1122",
      },
    ]);
    vi.spyOn(learningService, "listMyCertificates").mockResolvedValue([SAMPLE_CERT]);

    renderAt("/dashboard");

    expect(await screen.findByText(/Continue Learning/i)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /In Progress \(1\)/i })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Completed \(1\)/i }));
    expect(await screen.findByText("Completed Course")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Certificates \(1\)/i }));
    expect(await screen.findByText(/SS-2026-AABB1122/i)).toBeInTheDocument();
  });

  it("enrolls learner in free course from detail page and blocks paid direct enrollment", async () => {
    const user = userEvent.setup();
    vi.spyOn(courseService, "getPublicCourseDetail").mockResolvedValue(SAMPLE_COURSE);
    vi.spyOn(learningService, "listMyEnrollments").mockResolvedValue([]);
    const enrollSpy = vi
      .spyOn(learningService, "enrollInCourse")
      .mockResolvedValue({ ...ACTIVE_ENROLLMENT, progressPercent: 0, completedLessonsCount: 0 });
    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: SAMPLE_COURSE,
      enrollment: { ...ACTIVE_ENROLLMENT, progressPercent: 0, completedLessonsCount: 0 },
      lessonProgress: [],
    });

    renderAt("/courses/typescript-systems");

    const enrollBtn = await screen.findByRole("button", { name: /Enroll for Free/i });
    await user.click(enrollBtn);

    expect(enrollSpy).toHaveBeenCalledWith("course-1");
    expect(await screen.findByRole("heading", { name: "TypeScript Systems" })).toBeInTheDocument();
  });

  it("plays video lesson, completes it, runs quiz assessment, and displays certificate modal", async () => {
    const user = userEvent.setup();
    const quizDto: AssessmentDto = {
      id: "quiz-1",
      courseId: "course-1",
      sectionId: "sec-1",
      lessonId: "les-2",
      title: "Module 1 Assessment",
      description: "Check your understanding.",
      passingScorePercent: 70,
      maxAttempts: 3,
      questions: [
        {
          questionId: "q-1",
          prompt: "Which tool compiles TypeScript?",
          options: ["tsc", "eslint"],
        },
      ],
      attemptsUsed: 0,
      passed: false,
      bestScorePercent: null,
    };

    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: SAMPLE_COURSE,
      enrollment: { ...ACTIVE_ENROLLMENT, progressPercent: 0, completedLessonsCount: 0 },
      lessonProgress: [],
    });
    vi.spyOn(learningService, "updateLessonProgress").mockImplementation(
      async (_courseId, lessonId, input) => ({
        progress: {
          id: "prog-1",
          userId: "learner-1",
          courseId: "course-1",
          enrollmentId: "enr-1",
          lessonId,
          isCompleted: Boolean(input.markCompleted),
          lastPositionSeconds: input.lastPositionSeconds ?? 0,
          videoDurationSeconds: input.videoDurationSeconds ?? null,
          watchPercent: 0,
          startedAt: new Date().toISOString(),
          totalWatchedSeconds: input.watchedSecondsDelta ?? 0,
          completedAt: input.markCompleted ? new Date().toISOString() : null,
          updatedAt: new Date().toISOString(),
        },
        enrollment: ACTIVE_ENROLLMENT,
        certificateIssued: null,
      }),
    );
    vi.spyOn(learningService, "getLearnerAssessment").mockResolvedValue(quizDto);
    const submitSpy = vi.spyOn(learningService, "submitAssessmentAttempt").mockResolvedValue({
      id: "att-1",
      assessmentId: "quiz-1",
      userId: "learner-1",
      courseId: "course-1",
      attemptNumber: 1,
      scorePercent: 100,
      passed: true,
      passingScorePercent: 70,
      submittedAt: new Date().toISOString(),
      feedback: [
        {
          questionId: "q-1",
          selectedOptionIndex: 0,
          isCorrect: true,
          correctOptionIndex: 0,
          explanation: "tsc is the TypeScript compiler.",
        },
      ],
      enrollment: {
        ...ACTIVE_ENROLLMENT,
        status: "completed",
        progressPercent: 100,
        completedLessonsCount: 2,
        certificateId: "cert-1",
        certificateNumber: "SS-2026-AABB1122",
      },
      certificateIssued: SAMPLE_CERT,
    });

    renderAt("/learn/typescript-systems");

    const completeBtn = await screen.findByRole("button", { name: /Mark Complete & Continue/i });
    await user.click(completeBtn);

    expect(await screen.findByText(/Which tool compiles TypeScript\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "tsc" }));
    await user.click(screen.getByRole("button", { name: /Submit Quiz Answers/i }));

    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Course Completed!/i)).toBeInTheDocument();
    expect(screen.getByText(/SS-2026-AABB1122/i)).toBeInTheDocument();
  });

  it("publicly verifies certificate by certificate number", async () => {
    vi.spyOn(learningService, "verifyCertificate").mockResolvedValue({
      certificateNumber: "SS-2026-AABB1122",
      learnerNameSnapshot: "Amina Rahman",
      courseTitleSnapshot: "TypeScript Systems",
      instructorNameSnapshot: "Prof. Kavya Rao",
      issuedAt: new Date().toISOString(),
      isValid: true,
    });

    renderAt("/certificates/SS-2026-AABB1122");

    expect(await screen.findByText(/Verified Credential/i)).toBeInTheDocument();
    expect(screen.getByText("Amina Rahman")).toBeInTheDocument();
    expect(screen.getByText("TypeScript Systems")).toBeInTheDocument();
  });

  it("renders /my-learning with recent lessons, quiz results, category filters, and enhanced course detail metrics", async () => {
    const user = userEvent.setup();
    vi.spyOn(learningService, "getStudentLearningDashboard").mockResolvedValue({
      enrollments: [
        {
          ...ACTIVE_ENROLLMENT,
          categoryName: "Programming & Software Development",
          instructorName: "Prof. Kavya Rao",
          courseLevel: "intermediate",
          lastLessonId: "les-1",
          lastLessonTitle: "Strict Compiler Options",
          lastLessonType: "video",
        },
      ],
      recentLessons: [
        {
          lessonId: "les-1",
          lessonTitle: "Strict Compiler Options",
          lessonType: "video",
          sectionTitle: "Foundations",
          courseId: "course-1",
          courseSlug: "typescript-systems",
          courseTitle: "TypeScript Systems",
          isCompleted: true,
          lastPositionSeconds: 140,
          durationMinutes: 15,
          updatedAt: new Date().toISOString(),
        },
      ],
      recentQuizResults: [
        {
          attemptId: "att-10",
          assessmentId: "quiz-1",
          assessmentTitle: "Type Systems Check",
          lessonId: "les-2",
          courseId: "course-1",
          courseSlug: "typescript-systems",
          courseTitle: "TypeScript Systems",
          scorePercent: 92,
          passingScorePercent: 70,
          passed: true,
          attemptNumber: 1,
          submittedAt: new Date().toISOString(),
        },
      ],
      pendingAssignments: [],
      certificates: [SAMPLE_CERT],
    });

    const myLearningView = renderAt("/my-learning");
    expect(await screen.findByRole("heading", { name: "My Learning" })).toBeInTheDocument();
    expect(await screen.findByText("Type Systems Check")).toBeInTheDocument();
    expect(screen.getByText("Recently Accessed Lessons")).toBeInTheDocument();
    expect(screen.getAllByText(/Strict Compiler Options/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("92% (Passed)")).toBeInTheDocument();
    expect(screen.getByText(/No pending course assignments/i)).toBeInTheDocument();
    myLearningView.unmount();

    vi.spyOn(courseService, "getPublicCourseDetail").mockResolvedValue({
      ...SAMPLE_COURSE,
      enrollmentCount: 24,
      ratingAverage: 0,
      ratingCount: 0,
      reviewSummary: { ratingAverage: 0, ratingCount: 0, recentReviews: [] },
      instructor: {
        ...SAMPLE_COURSE.instructor!,
        bio: "Principal TypeScript educator focused on production architecture.",
        qualificationsSummary: "M.Tech CS • 12 years building distributed Node services",
        publishedCoursesCount: 3,
        totalStudentsCount: 240,
      },
    });
    vi.spyOn(learningService, "listMyEnrollments").mockResolvedValue([]);

    renderAt("/courses/typescript-systems");
    expect(await screen.findByText(/New course • No reviews yet/i)).toBeInTheDocument();
    expect(screen.getByText(/24 students enrolled/i)).toBeInTheDocument();
    expect(screen.getByText(/This Course Includes/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Principal TypeScript educator focused on production architecture/i),
    ).toBeInTheDocument();
    const expandAll = screen.queryByRole("button", { name: /Expand All/i });
    if (expandAll) {
      await user.click(expandAll);
    }
  });

  it("renders honest video-unavailable state, custom player controls when media is loaded, and module progress indicators", async () => {
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:http://localhost/mock-video");
    URL.revokeObjectURL = vi.fn();

    try {
      // 1. Video lesson with NO mediaAssetKey -> honest unavailable state (no fake player)
      vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
        course: {
          ...SAMPLE_COURSE,
          sections: [
            {
              ...SAMPLE_COURSE.sections[0]!,
              lessons: [
                {
                  ...SAMPLE_COURSE.sections[0]!.lessons[0]!,
                  mediaAssetKey: null,
                },
                SAMPLE_COURSE.sections[0]!.lessons[1]!,
              ],
            },
          ],
        },
        enrollment: ACTIVE_ENROLLMENT,
        lessonProgress: [],
      });

      const unavailableView = renderAt("/learn/typescript-systems");
      expect(await screen.findByText(/Video not available for this lesson/i)).toBeInTheDocument();
      expect(screen.getByText(/0\/2 completed/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Previous Lesson/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /Next Lesson/i })).toBeEnabled();
      unavailableView.unmount();

      // 2. Video lesson WITH mediaAssetKey & captionsVtt -> renders custom video player controls
      vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
        course: {
          ...SAMPLE_COURSE,
          sections: [
            {
              ...SAMPLE_COURSE.sections[0]!,
              lessons: [
                {
                  ...SAMPLE_COURSE.sections[0]!.lessons[0]!,
                  mediaAssetKey: "courses/c1/lesson1.mp4",
                  captionsVtt: "WEBVTT\n\n00:00.000 --> 00:04.000\nStrict TypeScript intro",
                },
                SAMPLE_COURSE.sections[0]!.lessons[1]!,
              ],
            },
          ],
        },
        enrollment: ACTIVE_ENROLLMENT,
        lessonProgress: [],
      });
      vi.spyOn(learningService, "fetchLessonMediaBlob").mockResolvedValue({
        blob: new Blob(["mock-mp4"], { type: "video/mp4" }),
        mimeType: "video/mp4",
      });

      const playerView = renderAt("/learn/typescript-systems");
      expect(await screen.findByRole("button", { name: /Play video/i })).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: /Playback speed/i })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: /Volume/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Disable captions/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Enter fullscreen/i })).toBeInTheDocument();
      playerView.unmount();

      // 3. M2.3: /my-learning shows paused timestamp on Continue Learning & module progress in Player
      vi.spyOn(learningService, "getStudentLearningDashboard").mockResolvedValue({
        enrollments: [
          {
            ...ACTIVE_ENROLLMENT,
            lastLessonId: "les-1",
            lastLessonTitle: "Intro Video",
            lastPositionSeconds: 140,
            moduleProgress: [
              {
                sectionId: "sec-1",
                title: "Foundations",
                totalLessons: 2,
                completedLessons: 1,
                requiredLessons: 2,
                completedRequiredLessons: 1,
                progressPercent: 50,
                isCompleted: false,
              },
            ],
          },
        ],
        recentLessons: [],
        recentQuizResults: [],
        pendingAssignments: [],
        certificates: [],
      });
      const myLearningResumeView = renderAt("/my-learning");
      expect(await screen.findByText(/Stopped at: Intro Video \(2:20\)/i)).toBeInTheDocument();
      expect(screen.getAllByText(/\(2:20\)/i).length).toBeGreaterThanOrEqual(2);
      myLearningResumeView.unmount();
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
    }
  });

  it("M2.4: renders multi-type timed quiz with attempt history and interactive assignment submission UI", async () => {
    const user = userEvent.setup();
    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: {
        ...SAMPLE_COURSE,
        sections: [
          {
            ...SAMPLE_COURSE.sections[0]!,
            lessons: [
              {
                lessonId: "les-quiz-m24",
                title: "Multi-Format Quiz",
                description: "Covers multiple select and short answer.",
                type: "quiz",
                durationMinutes: 10,
                isFreePreview: false,
                mediaAssetKey: null,
                order: 0,
              },
              {
                lessonId: "les-assign-m24",
                title: "Capstone Write-Up",
                description: "Submit your architecture notes.",
                type: "assignment",
                durationMinutes: 30,
                isFreePreview: false,
                mediaAssetKey: null,
                order: 1,
              },
            ],
          },
        ],
      },
      enrollment: {
        ...ACTIVE_ENROLLMENT,
        lastLessonId: "les-quiz-m24",
        progressPercent: 0,
        completedLessonsCount: 0,
      },
      lessonProgress: [],
    });

    vi.spyOn(learningService, "updateLessonProgress").mockResolvedValue({
      progress: {
        id: "prog-m24",
        userId: "learner-1",
        courseId: "course-1",
        enrollmentId: "enr-1",
        lessonId: "les-quiz-m24",
        isCompleted: false,
        lastPositionSeconds: 0,
        totalWatchedSeconds: 0,
        completedAt: null,
        updatedAt: new Date().toISOString(),
      },
      enrollment: ACTIVE_ENROLLMENT,
      certificateIssued: null,
    });

    vi.spyOn(learningService, "getLearnerAssessment").mockResolvedValue({
      id: "quiz-m24",
      courseId: "course-1",
      sectionId: "sec-1",
      lessonId: "les-quiz-m24",
      title: "Timed Systems Evaluation",
      description: "Answer all formats cleanly.",
      passingScorePercent: 70,
      maxAttempts: 3,
      timeLimitMinutes: 10,
      questions: [
        {
          questionId: "q-multi",
          type: "multiple_select",
          prompt: "Pick valid HTTP verbs:",
          options: ["GET", "BOOT", "POST"],
        },
        {
          questionId: "q-short",
          type: "short_answer",
          prompt: "Name the TypeScript compiler command:",
          options: [],
        },
      ],
      attemptsUsed: 1,
      passed: false,
      bestScorePercent: 50,
      attemptHistory: [
        {
          attemptNumber: 1,
          scorePercent: 50,
          passed: false,
          durationSeconds: 45,
          submittedAt: new Date().toISOString(),
        },
      ],
    });

    const submitQuizSpy = vi.spyOn(learningService, "submitAssessmentAttempt").mockResolvedValue({
      id: "att-m24-2",
      assessmentId: "quiz-m24",
      userId: "learner-1",
      courseId: "course-1",
      attemptNumber: 2,
      scorePercent: 100,
      passed: true,
      passingScorePercent: 70,
      durationSeconds: 30,
      submittedAt: new Date().toISOString(),
      feedback: [
        {
          questionId: "q-multi",
          type: "multiple_select",
          selectedOptionIndex: 0,
          selectedOptionIndices: [0, 2],
          isCorrect: true,
          correctOptionIndex: 0,
          correctOptionIndices: [0, 2],
        },
        {
          questionId: "q-short",
          type: "short_answer",
          selectedOptionIndex: -1,
          shortAnswerText: "tsc",
          isCorrect: true,
          correctOptionIndex: 0,
          acceptedAnswers: ["tsc"],
        },
      ],
      enrollment: { ...ACTIVE_ENROLLMENT, progressPercent: 50 },
      certificateIssued: null,
    });

    vi.spyOn(learningService, "getLearnerAssignment").mockResolvedValue({
      assignment: {
        id: "assign-m24",
        courseId: "course-1",
        sectionId: "sec-1",
        lessonId: "les-assign-m24",
        title: "Architecture Spec Brief",
        instructions: "Describe module boundaries clearly.",
        dueAt: null,
        maxPoints: 100,
        allowFileUpload: true,
        allowTextSubmission: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      mySubmission: null,
    });

    const submitAssignmentSpy = vi
      .spyOn(learningService, "submitLearnerAssignment")
      .mockResolvedValue({
        id: "sub-m24",
        courseId: "course-1",
        assignmentId: "assign-m24",
        lessonId: "les-assign-m24",
        userId: "learner-1",
        enrollmentId: "enr-1",
        textResponse: "Layered architecture summary",
        attachmentFilename: null,
        attachmentMimeType: null,
        hasAttachment: false,
        status: "submitted",
        score: null,
        maxPoints: 100,
        feedback: "",
        submittedAt: new Date().toISOString(),
        gradedAt: null,
      });

    const view = renderAt("/learn/typescript-systems");
    expect(await screen.findByText(/Timed Systems Evaluation/i)).toBeInTheDocument();
    expect(screen.getByText(/Attempt History \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Pick valid HTTP verbs:/i)).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "GET" }));
    await user.click(screen.getByRole("checkbox", { name: "POST" }));
    await user.type(screen.getByLabelText(/Your Answer/i), "tsc");
    await user.click(screen.getByRole("button", { name: /Submit Quiz Answers/i }));

    expect(submitQuizSpy).toHaveBeenCalledTimes(1);
    expect(submitQuizSpy.mock.calls[0]?.[2].answers).toEqual([
      { questionId: "q-multi", selectedOptionIndices: [0, 2] },
      { questionId: "q-short", shortAnswerText: "tsc" },
    ]);

    // Switch to Assignment lesson and submit written response
    await user.click(screen.getByRole("button", { name: /Capstone Write-Up/i }));
    expect(await screen.findByText(/Architecture Spec Brief/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Written Submission/i), "Layered architecture summary");
    await user.click(screen.getByRole("button", { name: /Submit Assignment/i }));
    expect(submitAssignmentSpy).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
