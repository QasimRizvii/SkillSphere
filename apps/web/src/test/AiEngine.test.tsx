import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  AiAssessmentAssistDto,
  AiInsightsPayloadDto,
  AiQuotaSummaryDto,
  AiTutorChatResponseDto,
  AssessmentDto,
  CourseDetailDto,
  EnrollmentDto,
  LearningPlanDto,
  PublicUserDto,
  TopicExplanationDto,
} from "@skillsphere/shared-types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as aiService from "@/services/aiService";
import * as learningService from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";

function makeLearner(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "learner-1",
    fullName: "Nadia Rahman",
    email: "nadia@example.com",
    capabilities: { learner: true, teacher: false },
    teacherStatus: "none",
    adminRole: "none",
    subscriptionTier: "free",
    isEmailVerified: true,
    status: "active",
    headline: "AI Builder",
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

const SAMPLE_QUOTA: AiQuotaSummaryDto = {
  tier: "free",
  dailyRequestLimit: 10,
  dailyRequestsUsed: 2,
  dailyRequestsRemaining: 8,
  dailyTokenLimit: 15000,
  dailyTokensUsed: 420,
  dailyTokensRemaining: 14580,
  monthlyRequestLimit: 120,
  monthlyRequestsUsed: 5,
  maxInputChars: 1200,
  maxOutputTokens: 600,
};

const SAMPLE_COURSE: CourseDetailDto = {
  id: "course-1",
  teacherId: "teacher-1",
  teacherProfileId: "tp-1",
  instructor: {
    userId: "teacher-1",
    displayName: "Prof. Vikram Sethi",
    headline: "Principal AI Architect",
    expertiseAreas: ["TypeScript", "RAG"],
    isVerifiedEducator: true,
  },
  title: "TypeScript & RAG Systems",
  slug: "typescript-rag-systems",
  subtitle: "Grounded AI retrieval pipelines",
  description: "End-to-end course on TypeScript APIs and grounded RAG retrieval.",
  categoryId: "cat-1",
  categoryName: "AI Engineering",
  categorySlug: "ai-engineering",
  level: "intermediate",
  language: "English",
  thumbnailUrl: null,
  promoVideoMeta: null,
  pricing: { isFree: true, amount: 0, currency: "INR" },
  learningOutcomes: ["Implement strict AI quotas"],
  prerequisites: [],
  tags: ["typescript", "rag"],
  sections: [
    {
      sectionId: "sec-1",
      title: "Module 1",
      description: "",
      order: 0,
      lessons: [
        {
          lessonId: "les-1",
          title: "Chunk Scoring Basics",
          description: "Keyword overlap retrieval.",
          type: "article",
          durationMinutes: 10,
          isFreePreview: true,
          mediaAssetKey: null,
          order: 0,
        },
        {
          lessonId: "les-2",
          title: "Grounding Checkpoint",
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
  ratingCount: 3,
  enrollmentCount: 25,
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  reviewSummary: { ratingAverage: 5, ratingCount: 3, recentReviews: [] },
};

const SAMPLE_ENROLLMENT: EnrollmentDto = {
  id: "enr-1",
  userId: "learner-1",
  courseId: "course-1",
  courseTitle: "TypeScript & RAG Systems",
  courseSlug: "typescript-rag-systems",
  status: "active",
  enrolledAt: new Date().toISOString(),
  lastAccessedAt: new Date().toISOString(),
  lastLessonId: "les-2",
  progressPercent: 50,
  completedLessonsCount: 1,
  totalLessonsSnapshot: 2,
  completedAt: null,
  certificateId: null,
  certificateNumber: null,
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

describe("SkillSphere M6 Engine: AI Hub, Topic Explainer, Tutor Drawer & Quiz Hints", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeLearner(),
      isInitialized: true,
    });
  });

  it("renders AI Learning Hub quota meter, tutor chat citations, roadmap generator, topic explainer difficulty levels, and insights", async () => {
    const user = userEvent.setup();

    vi.spyOn(aiService, "getAiQuota").mockResolvedValue(SAMPLE_QUOTA);
    vi.spyOn(aiService, "listMyLearningRoadmaps").mockResolvedValue([]);

    const tutorReply: AiTutorChatResponseDto = {
      reply: "Break chunk scoring into tokenization and overlap counting.",
      citations: [{ sourceTitle: "Chunk Scoring Basics", snippet: "Keyword overlap retrieval." }],
      provider: "mock-rule-based",
      model: "skillsphere-deterministic-v1",
      cached: false,
      tokensInput: 30,
      tokensOutput: 45,
      quota: { ...SAMPLE_QUOTA, dailyRequestsUsed: 3, dailyRequestsRemaining: 7 },
    };
    const tutorSpy = vi.spyOn(aiService, "sendTutorMessage").mockResolvedValue(tutorReply);

    const roadmapRes: LearningPlanDto = {
      id: "plan-1",
      userId: "learner-1",
      goal: "Build TypeScript AI backends",
      targetRole: "AI Backend Engineer",
      currentLevel: "beginner",
      weeklyHours: 6,
      summary: "Structured 6 hrs/week plan.",
      milestones: [
        {
          stepNumber: 1,
          title: "Core TypeScript Contracts",
          description: "Master Zod & strict DTOs.",
          estimatedHours: 6,
          recommendedCourseIds: [],
          completed: false,
        },
      ],
      studySchedule: [{ dayLabel: "Mon / Wed", focusTopic: "Schemas & APIs", durationMinutes: 90 }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    vi.spyOn(aiService, "generateLearningRoadmap").mockResolvedValue(roadmapRes);

    const explainSpy = vi
      .spyOn(aiService, "explainTopic")
      .mockImplementation(async (input): Promise<TopicExplanationDto> => ({
        topic: input.topic,
        difficulty: input.difficulty,
        explanation: `Clear ${input.difficulty} breakdown of ${input.topic}.`,
        keyTakeaways: ["Focus on core invariants"],
        examples: [`Minimal ${input.difficulty} snippet`],
        nextSteps: ["Practice with a short quiz"],
        cached: input.difficulty === "advanced",
        provider: "mock-rule-based",
        model: "skillsphere-deterministic-v1",
      }));

    const insightsPayload: AiInsightsPayloadDto = {
      skillGap: {
        targetRole: "Full-Stack Engineer",
        currentStrengths: ["TypeScript & RAG Systems"],
        priorityGaps: [
          {
            skill: "Load Testing",
            gapLevel: "medium",
            recommendedAction: "Benchmark critical endpoints.",
          },
        ],
        readinessScorePercent: 68,
      },
      progressInsights: {
        summary: "Steady progress across active modules.",
        activeCoursesCount: 1,
        completedCoursesCount: 0,
        averageProgressPercent: 50,
        assessmentAveragePercent: 85,
        strengths: ["Consistent pace"],
        recommendedActions: ["Complete the module quiz."],
      },
      provider: "mock-rule-based",
      model: "skillsphere-deterministic-v1",
      cached: false,
    };
    vi.spyOn(aiService, "getLearningInsights").mockResolvedValue(insightsPayload);
    vi.spyOn(aiService, "getCourseRecommendations").mockResolvedValue({
      recommendations: [
        {
          courseId: "course-2",
          slug: "distributed-caching",
          title: "Distributed Caching Patterns",
          subtitle: "Redis TTL strategies",
          reason: "Matches your interest in scalable backends.",
          matchScore: 91,
          pricing: { isFree: false, amount: 149, currency: "INR" },
        },
      ],
      provider: "mock-rule-based",
      model: "skillsphere-deterministic-v1",
      cached: false,
    });

    renderAt("/ai-hub");

    expect(await screen.findByText(/2 \/ 10 requests today/i)).toBeInTheDocument();
    expect(screen.getByText(/FREE TIER/i)).toBeInTheDocument();

    // Tutor tab interaction
    await user.type(screen.getByLabelText(/Ask AI Tutor/i), "How does chunk scoring work?");
    await user.click(screen.getByRole("button", { name: /Send/i }));
    expect(tutorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ message: "How does chunk scoring work?" }),
    );
    expect(await screen.findByText(/Break chunk scoring into tokenization/i)).toBeInTheDocument();
    expect(screen.getByText(/Source:/i)).toBeInTheDocument();

    // Roadmap tab
    await user.click(screen.getByRole("tab", { name: /Learning Roadmap/i }));
    await user.click(screen.getByRole("button", { name: /Generate Personalized Roadmap/i }));
    expect(await screen.findByText(/Step 1: Core TypeScript Contracts/i)).toBeInTheDocument();

    // Topic Explainer tab with difficulty toggle
    await user.click(screen.getByRole("tab", { name: /Topic Explainer/i }));
    await user.type(screen.getByLabelText(/Concept or Topic/i), "RAG Chunking");
    await user.click(screen.getByRole("button", { name: /^Explain Topic$/i }));
    expect(
      await screen.findByText(/Clear beginner breakdown of RAG Chunking/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Advanced$/i }));
    expect(explainSpy).toHaveBeenLastCalledWith({
      topic: "RAG Chunking",
      difficulty: "advanced",
      contextCourseId: null,
    });
    expect(
      await screen.findByText(/Clear advanced breakdown of RAG Chunking/i),
    ).toBeInTheDocument();

    // Insights tab
    await user.click(screen.getByRole("tab", { name: /Skill Gap & Insights/i }));
    expect(await screen.findByText(/68% Ready/i)).toBeInTheDocument();
    expect(screen.getByText(/Load Testing/i)).toBeInTheDocument();

    // Recommendations tab
    await user.click(screen.getByRole("tab", { name: /Recommendations/i }));
    expect(await screen.findByText(/Distributed Caching Patterns/i)).toBeInTheDocument();
  });

  it("supports course-scoped Ask SkillSphere drawer and quiz Get Hint inside CoursePlayerPage", async () => {
    const user = userEvent.setup();

    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: SAMPLE_COURSE,
      enrollment: SAMPLE_ENROLLMENT,
      lessonProgress: [],
    });

    const assessment: AssessmentDto = {
      id: "assess-1",
      courseId: "course-1",
      sectionId: "sec-1",
      lessonId: "les-2",
      title: "Grounding Checkpoint",
      description: "Verify retrieval concepts.",
      passingScorePercent: 70,
      maxAttempts: 3,
      attemptsUsed: 0,
      bestScorePercent: null,
      passed: false,
      questions: [
        {
          questionId: "q-1",
          prompt: "Why use delimiters in tutor prompts?",
          options: ["Isolate user text from instructions", "Skip validation"],
        },
      ],
    };
    vi.spyOn(learningService, "getLearnerAssessment").mockResolvedValue(assessment);

    const hintResponse: AiAssessmentAssistDto = {
      mode: "hint",
      lessonId: "les-2",
      guidance: "Think about prompt injection isolation.",
      keyConcepts: ["Delimiter boundaries"],
      provider: "mock-rule-based",
      model: "skillsphere-deterministic-v1",
    };
    const assistSpy = vi
      .spyOn(aiService, "requestAssessmentAssist")
      .mockResolvedValue(hintResponse);

    const tutorSpy = vi.spyOn(aiService, "sendTutorMessage").mockResolvedValue({
      reply: "Delimiters keep user input untrusted inside structured blocks.",
      citations: [{ sourceTitle: "Chunk Scoring Basics", snippet: "Keyword overlap retrieval." }],
      provider: "mock-rule-based",
      model: "skillsphere-deterministic-v1",
      cached: false,
      tokensInput: 25,
      tokensOutput: 35,
      quota: SAMPLE_QUOTA,
    });

    renderAt("/learn/typescript-rag-systems");

    expect(await screen.findByText(/Why use delimiters in tutor prompts\?/i)).toBeInTheDocument();

    // Quiz hint button + keyConcepts rendering
    await user.click(screen.getByRole("button", { name: /Get Hint/i }));
    expect(assistSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        courseId: "course-1",
        lessonId: "les-2",
        questionId: "q-1",
        mode: "hint",
      }),
    );
    expect(await screen.findByText(/Think about prompt injection isolation/i)).toBeInTheDocument();
    expect(screen.getByText("Delimiter boundaries")).toBeInTheDocument();

    // Open in-player AI Tutor drawer & test Enter-key submit
    await user.click(screen.getByRole("button", { name: /Ask SkillSphere/i }));
    await user.type(
      screen.getByLabelText(/Ask lesson AI tutor/i),
      "Explain delimiter safety{Enter}",
    );

    expect(tutorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        courseId: "course-1",
        lessonId: "les-2",
        message: "Explain delimiter safety",
      }),
    );
    expect(
      await screen.findByText(/Delimiters keep user input untrusted inside structured blocks/i),
    ).toBeInTheDocument();

    // Failed AI request rolls back optimistic message and keeps typed prompt for retry
    tutorSpy.mockRejectedValueOnce(new Error("Temporary upstream error"));
    const inputEl = screen.getByLabelText(/Ask lesson AI tutor/i) as HTMLInputElement;
    await user.type(inputEl, "Retryable question{Enter}");
    expect(await screen.findByText(/AI Tutor could not answer right now/i)).toBeInTheDocument();
    expect(screen.queryByText("Retryable question")).not.toBeInTheDocument();
    expect(inputEl.value).toBe("Retryable question");
  }, 15000);
});
