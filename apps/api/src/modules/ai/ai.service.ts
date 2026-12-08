import type { PlatformSettingsDto } from "@skillsphere/shared-types";
import type {
  AiAssessmentAssistDto,
  AiFeatureType,
  AiGeneratedQuizDraftDto,
  AiInsightsPayloadDto,
  AiPlanTier,
  AiQuotaSummaryDto,
  AiTutorChatResponseDto,
  CourseRecommendationDto,
  LearningPlanDto,
  TopicExplanationDto,
} from "@skillsphere/shared-types";
import {
  type AiInsightsQuery,
  type AiTutorChatInput,
  type AssessmentAssistInput,
  courseCatalogQuerySchema,
  type ExplainTopicInput,
  type GenerateQuizDraftInput,
  type GenerateRoadmapInput,
} from "@skillsphere/validation";
import { AppError } from "../../utils/appError.js";
import type { IAuthRepository } from "../auth/auth.repository.js";
import type { ICourseRepository, StoredCourseRecord } from "../courses/course.repository.js";
import type { ILearningRepository } from "../learning/learning.repository.js";
import type {
  AiCourseChunkPayload,
  AiCourseContextPayload,
  IAiServiceClient,
} from "./ai.client.js";
import type { IAiRepository } from "./ai.repository.js";

interface TierPolicy {
  dailyRequestLimit: number;
  dailyTokenLimit: number;
  monthlyRequestLimit: number;
  maxInputChars: number;
  maxOutputTokens: number;
}

const TIER_POLICIES: Record<AiPlanTier, TierPolicy> = {
  free: {
    dailyRequestLimit: 10,
    dailyTokenLimit: 15000,
    monthlyRequestLimit: 120,
    maxInputChars: 1200,
    maxOutputTokens: 600,
  },
  pro: {
    dailyRequestLimit: 60,
    dailyTokenLimit: 120000,
    monthlyRequestLimit: 1200,
    maxInputChars: 2000,
    maxOutputTokens: 1000,
  },
};

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

function getUtcBoundaries(now: Date = new Date()): { dayStart: Date; monthStart: Date } {
  const dayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
  );
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  return { dayStart, monthStart };
}

function estimateCostUsd(provider: string, tokensInput: number, tokensOutput: number): number {
  const nonBillableProviders = new Set([
    "mock-rule-based",
    "deterministic",
    "deterministic-fallback",
    "fallback",
    "quota-gate",
    "upstream",
  ]);
  if (nonBillableProviders.has(provider.toLowerCase())) {
    return 0;
  }
  const usd = (tokensInput * 0.00015 + tokensOutput * 0.0006) / 1000;
  return Number(usd.toFixed(6));
}

function buildCourseContextPayload(
  course: StoredCourseRecord,
  focusLessonId?: string | null,
): { payload: AiCourseContextPayload; focusLessonTitle: string | null } {
  const chunks: AiCourseChunkPayload[] = [];
  let focusLessonTitle: string | null = null;

  if (course.description) {
    chunks.push({
      source_title: `${course.title} — Course Overview`,
      content: course.description.slice(0, 800),
    });
  }

  for (const section of course.sections) {
    for (const lesson of section.lessons) {
      if (focusLessonId && lesson.lessonId === focusLessonId) {
        focusLessonTitle = lesson.title;
      }
      chunks.push({
        source_title: `${section.title} > ${lesson.title}`,
        content: (lesson.description || `${lesson.type} lesson: ${lesson.title}`).slice(0, 700),
      });
    }
  }

  return {
    payload: {
      course_id: course.id,
      title: course.title,
      subtitle: course.subtitle,
      description: course.description,
      level: course.level,
      chunks: chunks.slice(0, 12),
    },
    focusLessonTitle,
  };
}

export class AiService {
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private platformSettingsProvider?: () => Promise<PlatformSettingsDto>;

  constructor(
    private readonly aiRepository: IAiRepository,
    private readonly aiClient: IAiServiceClient,
    private readonly authRepository: IAuthRepository,
    private readonly courseRepository: ICourseRepository,
    private readonly learningRepository: ILearningRepository,
  ) {}

  public setPlatformSettingsProvider(provider: () => Promise<PlatformSettingsDto>): void {
    this.platformSettingsProvider = provider;
  }

  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  private setCached<T>(key: string, value: T, ttlMs: number): void {
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  public async getQuotaSummary(userId: string): Promise<AiQuotaSummaryDto> {
    const user = await this.authRepository.findUserById(userId);
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    const tier: AiPlanTier = user.subscriptionTier === "pro" ? "pro" : "free";
    const basePolicy = TIER_POLICIES[tier];
    const dynamicSettings = this.platformSettingsProvider
      ? await this.platformSettingsProvider()
      : null;
    const defaultTierLimit = dynamicSettings
      ? tier === "pro"
        ? dynamicSettings.proDailyAiLimit
        : dynamicSettings.freeDailyAiLimit
      : basePolicy.dailyRequestLimit;
    const dailyRequestLimit =
      typeof user.customDailyAiLimit === "number" && user.customDailyAiLimit > 0
        ? user.customDailyAiLimit
        : defaultTierLimit;
    const policy = { ...basePolicy, dailyRequestLimit };
    const { dayStart, monthStart } = getUtcBoundaries();
    const usage = await this.aiRepository.getQuotaUsage(userId, dayStart, monthStart);

    return {
      tier,
      dailyRequestLimit: policy.dailyRequestLimit,
      dailyRequestsUsed: usage.dailyRequestsUsed,
      dailyRequestsRemaining: Math.max(0, policy.dailyRequestLimit - usage.dailyRequestsUsed),
      dailyTokenLimit: policy.dailyTokenLimit,
      dailyTokensUsed: usage.dailyTokensUsed,
      dailyTokensRemaining: Math.max(0, policy.dailyTokenLimit - usage.dailyTokensUsed),
      monthlyRequestLimit: policy.monthlyRequestLimit,
      monthlyRequestsUsed: usage.monthlyRequestsUsed,
      maxInputChars: policy.maxInputChars,
      maxOutputTokens: policy.maxOutputTokens,
    };
  }

  private async ensureQuotaAvailable(
    userId: string,
    featureType: AiFeatureType,
    courseId: string | null,
  ): Promise<AiQuotaSummaryDto> {
    const quota = await this.getQuotaSummary(userId);
    const dailyRequestsExceeded = quota.dailyRequestsUsed >= quota.dailyRequestLimit;
    const dailyTokensExceeded = quota.dailyTokensUsed >= quota.dailyTokenLimit;
    const monthlyRequestsExceeded = quota.monthlyRequestsUsed >= quota.monthlyRequestLimit;

    if (dailyRequestsExceeded || dailyTokensExceeded || monthlyRequestsExceeded) {
      await this.aiRepository.recordInteraction({
        userId,
        courseId,
        featureType,
        provider: "quota-gate",
        model: "quota-gate",
        tokensInput: 0,
        tokensOutput: 0,
        estimatedCostUsd: 0,
        cached: false,
        status: "quota_exceeded",
      });
      const reason = dailyRequestsExceeded
        ? `${quota.dailyRequestsUsed}/${quota.dailyRequestLimit} daily requests`
        : dailyTokensExceeded
          ? `${quota.dailyTokensUsed}/${quota.dailyTokenLimit} daily tokens`
          : `${quota.monthlyRequestsUsed}/${quota.monthlyRequestLimit} monthly requests`;
      throw new AppError(
        `AI usage limit reached for your ${quota.tier} plan (${reason}).`,
        429,
        "AI_QUOTA_EXCEEDED",
      );
    }
    return quota;
  }

  private async verifyLearnerCourseAccess(
    userId: string,
    courseId: string,
    lessonId?: string | null,
  ): Promise<StoredCourseRecord> {
    const course = await this.courseRepository.findCourseById(courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    if (course.teacherId === userId) {
      return course;
    }

    const enrollment = await this.learningRepository.findEnrollment(userId, course.id);
    if (enrollment && enrollment.status !== "revoked") {
      return course;
    }

    if (course.status === "published" && lessonId) {
      const lesson = course.sections.flatMap((s) => s.lessons).find((l) => l.lessonId === lessonId);
      if (lesson?.isFreePreview) {
        return course;
      }
    }

    throw new AppError(
      "Enroll in this course to use course-scoped AI assistance.",
      403,
      "NOT_ENROLLED",
    );
  }

  private async runWithProviderLogging<
    T extends {
      provider_used: string;
      model_used: string;
      tokens_input: number;
      tokens_output: number;
    },
  >(
    userId: string,
    courseId: string | null,
    featureType: AiFeatureType,
    fn: () => Promise<T>,
  ): Promise<T> {
    try {
      const result = await fn();
      await this.aiRepository.recordInteraction({
        userId,
        courseId,
        featureType,
        provider: result.provider_used,
        model: result.model_used,
        tokensInput: result.tokens_input,
        tokensOutput: result.tokens_output,
        estimatedCostUsd: estimateCostUsd(
          result.provider_used,
          result.tokens_input,
          result.tokens_output,
        ),
        cached: false,
        status: "success",
      });
      return result;
    } catch (error) {
      await this.aiRepository.recordInteraction({
        userId,
        courseId,
        featureType,
        provider: "upstream",
        model: "unavailable",
        tokensInput: 0,
        tokensOutput: 0,
        estimatedCostUsd: 0,
        cached: false,
        status: "provider_error",
      });
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(
        "AI learning assistant is temporarily unavailable. Please try again shortly.",
        503,
        "AI_SERVICE_UNAVAILABLE",
      );
    }
  }

  public async tutorChat(userId: string, input: AiTutorChatInput): Promise<AiTutorChatResponseDto> {
    const quota = await this.ensureQuotaAvailable(userId, "tutor", input.courseId ?? null);

    let courseContext: AiCourseContextPayload | null = null;
    let lessonTitle: string | null = null;
    if (input.courseId) {
      const course = await this.verifyLearnerCourseAccess(userId, input.courseId, input.lessonId);
      const built = buildCourseContextPayload(course, input.lessonId);
      courseContext = built.payload;
      lessonTitle = built.focusLessonTitle;
    }

    const safeMessage = input.message.slice(0, quota.maxInputChars);
    const upstream = await this.runWithProviderLogging(
      userId,
      input.courseId ?? null,
      "tutor",
      () =>
        this.aiClient.tutorChat({
          message: safeMessage,
          lesson_title: lessonTitle,
          course_context: courseContext,
          history: input.history.slice(-6).map((item) => ({
            role: item.role,
            content: item.content.slice(0, 600),
          })),
          max_output_tokens: quota.maxOutputTokens,
        }),
    );

    const updatedQuota = await this.getQuotaSummary(userId);
    return {
      reply: upstream.reply,
      citations: upstream.citations.map((item) => ({
        sourceTitle: item.source_title,
        snippet: item.snippet,
      })),
      provider: upstream.provider_used,
      model: upstream.model_used,
      cached: false,
      tokensInput: upstream.tokens_input,
      tokensOutput: upstream.tokens_output,
      quota: updatedQuota,
    };
  }

  public async generateRoadmap(
    userId: string,
    input: GenerateRoadmapInput,
  ): Promise<LearningPlanDto> {
    const quota = await this.ensureQuotaAvailable(userId, "roadmap", null);

    const published = await this.courseRepository.listPublicCourses(
      courseCatalogQuerySchema.parse({ page: 1, limit: 12, sort: "popular" }),
    );

    const upstream = await this.runWithProviderLogging(userId, null, "roadmap", () =>
      this.aiClient.generateRoadmap({
        goal: input.goal,
        target_role: input.targetRole,
        current_level: input.currentLevel,
        weekly_hours: input.weeklyHours,
        available_courses: published.items.map((course) => ({
          course_id: course.id,
          title: course.title,
          subtitle: course.subtitle,
          level: course.level,
          tags: course.tags,
        })),
        max_output_tokens: quota.maxOutputTokens,
      }),
    );

    return this.aiRepository.createLearningPlan({
      userId,
      goal: input.goal,
      targetRole: input.targetRole,
      currentLevel: input.currentLevel,
      weeklyHours: input.weeklyHours,
      summary: upstream.summary,
      milestones: upstream.milestones.map((m) => ({
        stepNumber: m.step_number,
        title: m.title,
        description: m.description,
        estimatedHours: m.estimated_hours,
        recommendedCourseIds: m.recommended_course_ids,
        completed: Boolean(m.completed),
      })),
      studySchedule: upstream.study_schedule.map((b) => ({
        dayLabel: b.day_label,
        focusTopic: b.focus_topic,
        durationMinutes: b.duration_minutes,
      })),
    });
  }

  public async listMyRoadmaps(userId: string): Promise<LearningPlanDto[]> {
    return this.aiRepository.listUserLearningPlans(userId);
  }

  public async explainTopic(
    userId: string,
    input: ExplainTopicInput,
  ): Promise<TopicExplanationDto> {
    let courseContext: AiCourseContextPayload | null = null;
    if (input.contextCourseId) {
      const course = await this.verifyLearnerCourseAccess(userId, input.contextCourseId, null);
      courseContext = buildCourseContextPayload(course, null).payload;
    }

    const cacheKey = `explain::${input.topic.trim().toLowerCase()}::${input.difficulty}::${input.contextCourseId ?? "global"}`;
    const cached = this.getCached<TopicExplanationDto>(cacheKey);
    if (cached) {
      await this.aiRepository.recordInteraction({
        userId,
        courseId: input.contextCourseId ?? null,
        featureType: "topic_explain",
        provider: cached.provider,
        model: cached.model,
        tokensInput: 0,
        tokensOutput: 0,
        estimatedCostUsd: 0,
        cached: true,
        status: "success",
      });
      return { ...cached, cached: true };
    }

    const quota = await this.ensureQuotaAvailable(
      userId,
      "topic_explain",
      input.contextCourseId ?? null,
    );

    const upstream = await this.runWithProviderLogging(
      userId,
      input.contextCourseId ?? null,
      "topic_explain",
      () =>
        this.aiClient.explainTopic({
          topic: input.topic,
          difficulty: input.difficulty,
          course_context: courseContext,
          max_output_tokens: quota.maxOutputTokens,
        }),
    );

    const dto: TopicExplanationDto = {
      topic: upstream.topic,
      difficulty: upstream.difficulty,
      explanation: upstream.explanation,
      keyTakeaways: upstream.key_takeaways,
      examples: upstream.examples,
      nextSteps: upstream.next_steps,
      cached: false,
      provider: upstream.provider_used,
      model: upstream.model_used,
    };

    this.setCached(cacheKey, dto, 30 * 60 * 1000);
    return dto;
  }

  public async assessmentAssist(
    userId: string,
    input: AssessmentAssistInput,
  ): Promise<AiAssessmentAssistDto> {
    const course = await this.verifyLearnerCourseAccess(userId, input.courseId, input.lessonId);
    const assessment = await this.learningRepository.findAssessmentByLessonId(
      course.id,
      input.lessonId,
    );
    if (!assessment) {
      throw new AppError("Assessment not found for this lesson", 404, "ASSESSMENT_NOT_FOUND");
    }

    const question = assessment.questions.find((item) => item.questionId === input.questionId);
    if (!question) {
      throw new AppError("Quiz question not found", 404, "QUESTION_NOT_FOUND");
    }

    const lesson = course.sections
      .flatMap((s) => s.lessons)
      .find((l) => l.lessonId === input.lessonId);
    const lessonTitle = lesson?.title ?? assessment.title;

    let selectedOptionText: string | null = null;
    let correctOptionText: string | null = null;
    let explanation: string | null = null;

    if (input.mode === "explain_mistake") {
      const attempts = await this.learningRepository.listUserAttempts(userId, assessment.id);
      if (attempts.length === 0) {
        throw new AppError(
          "Submit an assessment attempt before requesting mistake explanations.",
          403,
          "ATTEMPT_REQUIRED",
        );
      }
      const targetAttempt =
        (input.attemptId ? attempts.find((a) => a.id === input.attemptId) : undefined) ??
        attempts[attempts.length - 1]!;
      const answer = targetAttempt.answers.find((a) => a.questionId === question.questionId);
      const qType = question.type ?? "single_choice";
      if (qType === "multiple_select") {
        selectedOptionText =
          answer?.selectedOptionIndices && answer.selectedOptionIndices.length > 0
            ? answer.selectedOptionIndices
                .map((idx) => question.options[idx])
                .filter(Boolean)
                .join(", ") || null
            : null;
        correctOptionText =
          (question.correctOptionIndices ?? [])
            .map((idx) => question.options[idx])
            .filter(Boolean)
            .join(", ") || null;
      } else if (qType === "short_answer") {
        selectedOptionText = answer?.shortAnswerText?.trim() || null;
        correctOptionText = question.acceptedAnswers?.[0] ?? null;
      } else {
        selectedOptionText =
          answer &&
          typeof answer.selectedOptionIndex === "number" &&
          question.options[answer.selectedOptionIndex]
            ? question.options[answer.selectedOptionIndex]!
            : null;
        correctOptionText = question.options[question.correctOptionIndex] ?? null;
      }
      explanation = question.explanation || null;
    }

    await this.ensureQuotaAvailable(userId, "assessment_assist", course.id);

    const upstream = await this.runWithProviderLogging(userId, course.id, "assessment_assist", () =>
      this.aiClient.assessmentAssist({
        mode: input.mode,
        lesson_title: lessonTitle,
        question_prompt: question.prompt,
        options: question.options,
        selected_option_text: selectedOptionText,
        correct_option_text: correctOptionText,
        explanation,
      }),
    );

    return {
      mode: upstream.mode,
      lessonId: input.lessonId,
      guidance: upstream.guidance,
      keyConcepts: upstream.key_concepts,
      provider: upstream.provider_used,
      model: upstream.model_used,
    };
  }

  public async getRecommendations(userId: string): Promise<{
    recommendations: CourseRecommendationDto[];
    cached: boolean;
    provider: string;
    model: string;
  }> {
    const enrollments = (await this.learningRepository.listUserEnrollments(userId)).filter(
      (e) => e.status !== "revoked",
    );
    const enrolledIds = enrollments.map((e) => e.courseId).sort();
    const cacheKey = `rec::${userId}::${enrolledIds.join(",")}`;
    const cached = this.getCached<{
      recommendations: CourseRecommendationDto[];
      cached: boolean;
      provider: string;
      model: string;
    }>(cacheKey);
    if (cached) {
      await this.aiRepository.recordInteraction({
        userId,
        courseId: null,
        featureType: "recommendations",
        provider: cached.provider,
        model: cached.model,
        tokensInput: 0,
        tokensOutput: 0,
        estimatedCostUsd: 0,
        cached: true,
        status: "success",
      });
      return { ...cached, cached: true };
    }

    await this.ensureQuotaAvailable(userId, "recommendations", null);

    const [catalog, plans] = await Promise.all([
      this.courseRepository.listPublicCourses(
        courseCatalogQuerySchema.parse({ page: 1, limit: 20, sort: "popular" }),
      ),
      this.aiRepository.listUserLearningPlans(userId),
    ]);

    const interests = [
      ...plans.map((p) => p.targetRole),
      ...enrollments.map((e) => e.categoryName || e.courseTitle || "").filter(Boolean),
    ];

    const upstream = await this.runWithProviderLogging(userId, null, "recommendations", () =>
      this.aiClient.recommendCourses({
        learner_interests: interests.length > 0 ? interests : ["software engineering"],
        enrolled_course_ids: enrolledIds,
        catalog_courses: catalog.items.map((c) => ({
          course_id: c.id,
          title: c.title,
          subtitle: c.subtitle,
          level: c.level,
          tags: c.tags,
        })),
      }),
    );

    const courseById = new Map(catalog.items.map((c) => [c.id, c]));
    const recommendations: CourseRecommendationDto[] = upstream.recommendations
      .map((rec) => {
        const course = courseById.get(rec.course_id);
        if (!course) return null;
        return {
          courseId: course.id,
          slug: course.slug,
          title: course.title,
          subtitle: course.subtitle,
          reason: rec.reason,
          matchScore: rec.match_score,
          pricing: { ...course.pricing },
        };
      })
      .filter((item): item is CourseRecommendationDto => item !== null);

    const payload = {
      recommendations,
      cached: false,
      provider: upstream.provider_used,
      model: upstream.model_used,
    };

    this.setCached(cacheKey, payload, 15 * 60 * 1000);
    return payload;
  }

  public async getInsights(userId: string, query: AiInsightsQuery): Promise<AiInsightsPayloadDto> {
    const enrollments = (await this.learningRepository.listUserEnrollments(userId)).filter(
      (e) => e.status !== "revoked",
    );
    const completedTopics = enrollments
      .filter((e) => e.status === "completed")
      .map((e) => e.courseTitle || e.courseId);
    const inProgressTopics = enrollments
      .filter((e) => e.status === "active")
      .map((e) => e.courseTitle || e.courseId);

    const fingerprint = enrollments
      .map((e) => `${e.courseId}:${e.progressPercent}:${e.status}`)
      .sort()
      .join("|");
    const cacheKey = `ins::${userId}::${query.targetRole.toLowerCase()}::${fingerprint}`;

    const cached = this.getCached<AiInsightsPayloadDto>(cacheKey);
    if (cached) {
      await this.aiRepository.recordInteraction({
        userId,
        courseId: null,
        featureType: "progress_insights",
        provider: cached.provider,
        model: cached.model,
        tokensInput: 0,
        tokensOutput: 0,
        estimatedCostUsd: 0,
        cached: true,
        status: "success",
      });
      return { ...cached, cached: true };
    }

    await this.ensureQuotaAvailable(userId, "progress_insights", null);

    const averageProgressPercent =
      enrollments.length > 0
        ? Math.round(
            enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length,
          )
        : 0;

    let assessmentAveragePercent: number | null = null;
    if (enrollments.length > 0) {
      const attemptGroups = await Promise.all(
        enrollments
          .slice(0, 5)
          .map((enrollment) =>
            this.learningRepository.listCourseAttempts(enrollment.courseId, userId),
          ),
      );
      const userScores = attemptGroups.flat().map((attempt) => attempt.scorePercent);
      if (userScores.length > 0) {
        assessmentAveragePercent = Math.round(
          userScores.reduce((sum, score) => sum + score, 0) / userScores.length,
        );
      }
    }

    const [gapRes, insightsRes] = await this.runWithProviderLogging(
      userId,
      null,
      "progress_insights",
      async () => {
        const [gap, insights] = await Promise.all([
          this.aiClient.analyzeSkillGap({
            target_role: query.targetRole,
            completed_topics: completedTopics,
            in_progress_topics: inProgressTopics,
          }),
          this.aiClient.progressInsights({
            active_courses_count: inProgressTopics.length,
            completed_courses_count: completedTopics.length,
            average_progress_percent: averageProgressPercent,
            assessment_average_percent: assessmentAveragePercent,
            recent_topics: [...inProgressTopics, ...completedTopics].slice(0, 6),
          }),
        ]);
        return {
          0: gap,
          1: insights,
          provider_used: insights.provider_used,
          model_used: insights.model_used,
          tokens_input: gap.tokens_input + insights.tokens_input,
          tokens_output: gap.tokens_output + insights.tokens_output,
        };
      },
    ).then((combined) => [combined[0], combined[1]] as const);

    const dto: AiInsightsPayloadDto = {
      skillGap: {
        targetRole: gapRes.target_role,
        currentStrengths: gapRes.current_strengths,
        priorityGaps: gapRes.priority_gaps.map((g) => ({
          skill: g.skill,
          gapLevel: g.gap_level,
          recommendedAction: g.recommended_action,
        })),
        readinessScorePercent: gapRes.readiness_score_percent,
      },
      progressInsights: {
        summary: insightsRes.summary,
        activeCoursesCount: inProgressTopics.length,
        completedCoursesCount: completedTopics.length,
        averageProgressPercent,
        assessmentAveragePercent,
        strengths: insightsRes.strengths,
        recommendedActions: insightsRes.recommended_actions,
      },
      provider: insightsRes.provider_used,
      model: insightsRes.model_used,
      cached: false,
    };

    this.setCached(cacheKey, dto, 10 * 60 * 1000);
    return dto;
  }

  public async generateQuizDraft(
    actorId: string,
    input: GenerateQuizDraftInput,
    options: { allowAdmin?: boolean } = {},
  ): Promise<AiGeneratedQuizDraftDto> {
    const course = await this.courseRepository.findCourseById(input.courseId);
    if (!course) {
      throw new AppError("Course not found", 404, "COURSE_NOT_FOUND");
    }

    if (course.teacherId !== actorId && !options.allowAdmin) {
      throw new AppError("You can only generate quizzes for your own courses", 403, "FORBIDDEN");
    }

    const lesson = course.sections
      .flatMap((s) => s.lessons)
      .find((l) => l.lessonId === input.lessonId);
    if (!lesson) {
      throw new AppError("Lesson not found in this course", 404, "LESSON_NOT_FOUND");
    }

    const quota = await this.ensureQuotaAvailable(actorId, "quiz_generate", course.id);

    const { payload: courseContext } = buildCourseContextPayload(course, lesson.lessonId);
    const upstream = await this.runWithProviderLogging(actorId, course.id, "quiz_generate", () =>
      this.aiClient.generateQuiz({
        course_context: courseContext,
        lesson_title: lesson.title,
        topic_focus: input.topicFocus,
        question_count: input.questionCount,
        difficulty: input.difficulty,
        max_output_tokens: quota.maxOutputTokens,
      }),
    );

    return {
      title: upstream.title,
      description: upstream.description,
      passingScorePercent: upstream.passing_score_percent,
      questions: upstream.questions.map((q) => ({
        prompt: q.prompt,
        options: q.options,
        correctOptionIndex: q.correct_option_index,
        explanation: q.explanation,
      })),
      provider: upstream.provider_used,
      model: upstream.model_used,
      tokensInput: upstream.tokens_input,
      tokensOutput: upstream.tokens_output,
    };
  }
}
