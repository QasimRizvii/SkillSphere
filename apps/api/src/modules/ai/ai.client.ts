import type { TopicDifficulty } from "@skillsphere/shared-types";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/appError.js";

export interface AiCourseChunkPayload {
  source_title: string;
  content: string;
}

export interface AiCourseContextPayload {
  course_id: string;
  title: string;
  subtitle?: string;
  description?: string;
  level?: string;
  chunks?: AiCourseChunkPayload[];
}

export interface AiUsageMetaPayload {
  tokens_input: number;
  tokens_output: number;
  model_used: string;
  provider_used: string;
}

export interface TutorChatUpstreamRequest {
  message: string;
  lesson_title?: string | null;
  course_context?: AiCourseContextPayload | null;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  max_output_tokens?: number;
}

export interface TutorChatUpstreamResponse extends AiUsageMetaPayload {
  reply: string;
  citations: Array<{ source_title: string; snippet: string }>;
}

export interface RoadmapUpstreamRequest {
  goal: string;
  target_role: string;
  current_level: TopicDifficulty;
  weekly_hours: number;
  available_courses: Array<{
    course_id: string;
    title: string;
    subtitle: string;
    level: string;
    tags: string[];
  }>;
  max_output_tokens?: number;
}

export interface RoadmapUpstreamResponse extends AiUsageMetaPayload {
  summary: string;
  milestones: Array<{
    step_number: number;
    title: string;
    description: string;
    estimated_hours: number;
    recommended_course_ids: string[];
    completed: boolean;
  }>;
  study_schedule: Array<{
    day_label: string;
    focus_topic: string;
    duration_minutes: number;
  }>;
}

export interface QuizGenerateUpstreamRequest {
  course_context: AiCourseContextPayload;
  lesson_title: string;
  topic_focus: string;
  question_count: number;
  difficulty: TopicDifficulty;
  max_output_tokens?: number;
}

export interface QuizGenerateUpstreamResponse extends AiUsageMetaPayload {
  title: string;
  description: string;
  passing_score_percent: number;
  questions: Array<{
    prompt: string;
    options: string[];
    correct_option_index: number;
    explanation: string;
  }>;
}

export interface AssessmentAssistUpstreamRequest {
  mode: "hint" | "explain_mistake";
  lesson_title: string;
  question_prompt: string;
  options: string[];
  selected_option_text?: string | null;
  correct_option_text?: string | null;
  explanation?: string | null;
}

export interface AssessmentAssistUpstreamResponse extends AiUsageMetaPayload {
  mode: "hint" | "explain_mistake";
  guidance: string;
  key_concepts: string[];
}

export interface ExplainTopicUpstreamRequest {
  topic: string;
  difficulty: TopicDifficulty;
  course_context?: AiCourseContextPayload | null;
  max_output_tokens?: number;
}

export interface ExplainTopicUpstreamResponse extends AiUsageMetaPayload {
  topic: string;
  difficulty: TopicDifficulty;
  explanation: string;
  key_takeaways: string[];
  examples: string[];
  next_steps: string[];
}

export interface RecommendationsUpstreamRequest {
  learner_interests: string[];
  enrolled_course_ids: string[];
  catalog_courses: Array<{
    course_id: string;
    title: string;
    subtitle: string;
    level: string;
    tags: string[];
  }>;
}

export interface RecommendationsUpstreamResponse extends AiUsageMetaPayload {
  recommendations: Array<{
    course_id: string;
    reason: string;
    match_score: number;
  }>;
}

export interface SkillGapUpstreamRequest {
  target_role: string;
  completed_topics: string[];
  in_progress_topics: string[];
}

export interface SkillGapUpstreamResponse extends AiUsageMetaPayload {
  target_role: string;
  current_strengths: string[];
  priority_gaps: Array<{
    skill: string;
    gap_level: "low" | "medium" | "high";
    recommended_action: string;
  }>;
  readiness_score_percent: number;
}

export interface ProgressInsightsUpstreamRequest {
  active_courses_count: number;
  completed_courses_count: number;
  average_progress_percent: number;
  assessment_average_percent?: number | null;
  recent_topics: string[];
}

export interface ProgressInsightsUpstreamResponse extends AiUsageMetaPayload {
  summary: string;
  strengths: string[];
  recommended_actions: string[];
}

export interface IAiServiceClient {
  tutorChat(payload: TutorChatUpstreamRequest): Promise<TutorChatUpstreamResponse>;
  generateRoadmap(payload: RoadmapUpstreamRequest): Promise<RoadmapUpstreamResponse>;
  generateQuiz(payload: QuizGenerateUpstreamRequest): Promise<QuizGenerateUpstreamResponse>;
  assessmentAssist(
    payload: AssessmentAssistUpstreamRequest,
  ): Promise<AssessmentAssistUpstreamResponse>;
  explainTopic(payload: ExplainTopicUpstreamRequest): Promise<ExplainTopicUpstreamResponse>;
  recommendCourses(
    payload: RecommendationsUpstreamRequest,
  ): Promise<RecommendationsUpstreamResponse>;
  analyzeSkillGap(payload: SkillGapUpstreamRequest): Promise<SkillGapUpstreamResponse>;
  progressInsights(
    payload: ProgressInsightsUpstreamRequest,
  ): Promise<ProgressInsightsUpstreamResponse>;
}

export class HttpAiServiceClient implements IAiServiceClient {
  constructor(
    private readonly baseUrl: string = env.AI_SERVICE_URL,
    private readonly internalSecret: string = env.AI_SERVICE_INTERNAL_SECRET,
    private readonly timeoutMs: number = 15000,
  ) {}

  private async postJson<TRequest, TResponse>(path: string, payload: TRequest): Promise<TResponse> {
    const cleanBase = this.baseUrl.replace(/\/+$/, "");
    let response: Response;
    try {
      response = await fetch(`${cleanBase}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Internal-Service-Key": this.internalSecret,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new AppError(
        "AI learning assistant is temporarily unavailable. Please try again shortly.",
        503,
        "AI_SERVICE_UNAVAILABLE",
      );
    }

    if (!response.ok) {
      let upstreamCode = "AI_SERVICE_UNAVAILABLE";
      let upstreamMessage = "AI learning assistant could not process this request right now.";
      try {
        const errBody = (await response.json()) as {
          detail?: { code?: string; message?: string } | string;
          message?: string;
        };
        if (errBody && typeof errBody.detail === "object" && errBody.detail !== null) {
          if (typeof errBody.detail.code === "string") upstreamCode = errBody.detail.code;
          if (typeof errBody.detail.message === "string") upstreamMessage = errBody.detail.message;
        } else if (typeof errBody?.detail === "string") {
          upstreamMessage = errBody.detail;
        } else if (typeof errBody?.message === "string") {
          upstreamMessage = errBody.message;
        }
      } catch {
        // Non-JSON upstream error body; retain default message
      }
      throw new AppError(
        upstreamMessage,
        response.status >= 400 && response.status < 600 ? response.status : 503,
        upstreamCode,
      );
    }

    return (await response.json()) as TResponse;
  }

  public tutorChat(payload: TutorChatUpstreamRequest): Promise<TutorChatUpstreamResponse> {
    return this.postJson("/internal/v1/tutor/chat", payload);
  }

  public generateRoadmap(payload: RoadmapUpstreamRequest): Promise<RoadmapUpstreamResponse> {
    return this.postJson("/internal/v1/roadmaps/generate", payload);
  }

  public generateQuiz(payload: QuizGenerateUpstreamRequest): Promise<QuizGenerateUpstreamResponse> {
    return this.postJson("/internal/v1/quizzes/generate", payload);
  }

  public assessmentAssist(
    payload: AssessmentAssistUpstreamRequest,
  ): Promise<AssessmentAssistUpstreamResponse> {
    return this.postJson("/internal/v1/assessments/assist", payload);
  }

  public explainTopic(payload: ExplainTopicUpstreamRequest): Promise<ExplainTopicUpstreamResponse> {
    return this.postJson("/internal/v1/topics/explain", payload);
  }

  public recommendCourses(
    payload: RecommendationsUpstreamRequest,
  ): Promise<RecommendationsUpstreamResponse> {
    return this.postJson("/internal/v1/recommendations", payload);
  }

  public analyzeSkillGap(payload: SkillGapUpstreamRequest): Promise<SkillGapUpstreamResponse> {
    return this.postJson("/internal/v1/analytics/skill-gap", payload);
  }

  public progressInsights(
    payload: ProgressInsightsUpstreamRequest,
  ): Promise<ProgressInsightsUpstreamResponse> {
    return this.postJson("/internal/v1/analytics/progress-insights", payload);
  }
}

export class DeterministicAiServiceClient implements IAiServiceClient {
  private readonly provider = "mock-rule-based";
  private readonly model = "skillsphere-deterministic-v1";

  public async tutorChat(payload: TutorChatUpstreamRequest): Promise<TutorChatUpstreamResponse> {
    const chunks = payload.course_context?.chunks ?? [];
    const tokens = payload.message
      .toLowerCase()
      .split(/\W+/)
      .filter((token) => token.length >= 3);

    const ranked = chunks
      .map((chunk) => {
        const lower = `${chunk.source_title} ${chunk.content}`.toLowerCase();
        const score = tokens.reduce((sum, token) => sum + (lower.includes(token) ? 1 : 0), 0);
        return { chunk, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    const citations = ranked.map((entry) => ({
      source_title: entry.chunk.source_title,
      snippet: entry.chunk.content.slice(0, 180),
    }));

    const contextHeader = payload.course_context
      ? `In "${payload.course_context.title}"${payload.lesson_title ? ` (${payload.lesson_title})` : ""}: `
      : "";

    const reply =
      citations.length > 0
        ? `${contextHeader}Based on "${citations[0]!.source_title}", focus on breaking the concept into inputs, state transitions, and verification checks: ${citations[0]!.snippet}`
        : `${contextHeader}Start by clarifying the core goal of your question, tracing one small concrete example step by step, and validating edge cases.`;

    return {
      reply,
      citations,
      tokens_input: Math.max(24, Math.ceil(payload.message.length / 4)),
      tokens_output: Math.max(36, Math.ceil(reply.length / 4)),
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async generateRoadmap(payload: RoadmapUpstreamRequest): Promise<RoadmapUpstreamResponse> {
    const courseIds = payload.available_courses.slice(0, 2).map((course) => course.course_id);
    const milestones = [
      {
        step_number: 1,
        title: `Core Foundations for ${payload.target_role}`,
        description: `Build ${payload.current_level}-ready fluency aligned with: ${payload.goal}.`,
        estimated_hours: Math.max(4, payload.weekly_hours),
        recommended_course_ids: courseIds.slice(0, 1),
        completed: false,
      },
      {
        step_number: 2,
        title: "Applied Guided Implementation",
        description: "Practice end-to-end exercises and complete lesson checkpoints.",
        estimated_hours: Math.max(6, payload.weekly_hours),
        recommended_course_ids: courseIds,
        completed: false,
      },
      {
        step_number: 3,
        title: "Assessment & Portfolio Verification",
        description: "Verify mastery with timed quizzes and a portfolio project.",
        estimated_hours: Math.max(4, Math.ceil(payload.weekly_hours * 0.8)),
        recommended_course_ids: [],
        completed: false,
      },
    ];

    const perSessionMinutes = Math.max(30, Math.round((payload.weekly_hours * 60) / 3));
    const study_schedule = [
      {
        day_label: "Mon / Wed",
        focus_topic: "Core concepts & guided lessons",
        duration_minutes: perSessionMinutes,
      },
      {
        day_label: "Fri",
        focus_topic: "Hands-on practice & flashcards",
        duration_minutes: perSessionMinutes,
      },
      {
        day_label: "Sun",
        focus_topic: "Quiz review & weak-area recap",
        duration_minutes: Math.max(30, Math.round(perSessionMinutes * 0.75)),
      },
    ];

    return {
      summary: `Structured ${payload.current_level} roadmap toward ${payload.target_role} at ${payload.weekly_hours} hrs/week.`,
      milestones,
      study_schedule,
      tokens_input: 95,
      tokens_output: 190,
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async generateQuiz(
    payload: QuizGenerateUpstreamRequest,
  ): Promise<QuizGenerateUpstreamResponse> {
    const subject = payload.topic_focus || payload.lesson_title;
    const questions = Array.from({ length: payload.question_count }, (_, index) => ({
      prompt: `[${payload.difficulty.toUpperCase()}] Question ${index + 1}: Which practice best supports ${subject} in ${payload.course_context.title}?`,
      options: [
        `Apply structured verification around ${subject}`,
        "Skip boundary checks and rely on assumptions",
        "Hardcode credentials inside client bundles",
        "Ignore state transitions during updates",
      ],
      correct_option_index: 0,
      explanation: `Structured verification around ${subject} ensures predictable, maintainable outcomes.`,
    }));

    return {
      title: `${payload.lesson_title} — AI Draft Quiz`,
      description: `AI-generated ${payload.difficulty} checkpoint covering ${subject}.`,
      passing_score_percent: 70,
      questions,
      tokens_input: 110,
      tokens_output: questions.length * 45,
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async assessmentAssist(
    payload: AssessmentAssistUpstreamRequest,
  ): Promise<AssessmentAssistUpstreamResponse> {
    if (payload.mode === "hint") {
      return {
        mode: "hint",
        guidance: `Re-read "${payload.question_prompt}" focusing on the underlying invariant from ${payload.lesson_title}, and eliminate options that introduce side effects or skip validation.`,
        key_concepts: [payload.lesson_title, "Invariant checking", "Eliminating edge-case traps"],
        tokens_input: 55,
        tokens_output: 42,
        model_used: this.model,
        provider_used: this.provider,
      };
    }

    const explanationText =
      payload.explanation ??
      "Compare your selected choice against the lesson invariant to see why the expected approach holds.";
    return {
      mode: "explain_mistake",
      guidance: `You selected "${payload.selected_option_text ?? "an option"}", whereas the expected concept centers on "${payload.correct_option_text ?? "the core principle"}". ${explanationText}`,
      key_concepts: [payload.lesson_title, "Post-attempt reflection", "Concept alignment"],
      tokens_input: 75,
      tokens_output: 56,
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async explainTopic(
    payload: ExplainTopicUpstreamRequest,
  ): Promise<ExplainTopicUpstreamResponse> {
    const depthMap: Record<TopicDifficulty, string> = {
      beginner: `Think of ${payload.topic} as a simple step-by-step recipe: clear inputs go in, one predictable rule runs, and a clean output comes out.`,
      intermediate: `${payload.topic} balances modularity, explicit data contracts, and predictable error boundaries in practical applications.`,
      advanced: `${payload.topic} involves trade-offs across concurrency, failure isolation, complexity bounds, and observability under scale.`,
    };

    return {
      topic: payload.topic,
      difficulty: payload.difficulty,
      explanation: depthMap[payload.difficulty],
      key_takeaways: [
        `Understand why ${payload.topic} exists and when to apply it`,
        `Watch out for boundary inputs and failure states in ${payload.topic}`,
        "Verify behavior with small repeatable tests",
      ],
      examples: [
        `Minimal ${payload.difficulty} walkthrough of ${payload.topic}`,
        `Common pitfall when misconfiguring ${payload.topic}`,
      ],
      next_steps: [
        `Try a short hands-on exercise using ${payload.topic}`,
        "Test your recall with a quick self-check quiz",
      ],
      tokens_input: 45,
      tokens_output: 95,
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async recommendCourses(
    payload: RecommendationsUpstreamRequest,
  ): Promise<RecommendationsUpstreamResponse> {
    const enrolled = new Set(payload.enrolled_course_ids);
    const interestTokens = payload.learner_interests
      .join(" ")
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 2);

    const candidates = payload.catalog_courses
      .filter((course) => !enrolled.has(course.course_id))
      .map((course, idx) => {
        const text = `${course.title} ${course.subtitle} ${course.tags.join(" ")}`.toLowerCase();
        const matches = interestTokens.filter((token) => text.includes(token));
        const score = Math.min(98, 65 + matches.length * 10 - idx);
        return {
          course_id: course.course_id,
          reason:
            matches.length > 0
              ? `Matches your focus on ${matches.slice(0, 2).join(" & ")}.`
              : `Builds next-step depth at the ${course.level} level.`,
          match_score: Math.max(40, score),
        };
      })
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, 4);

    return {
      recommendations: candidates,
      tokens_input: 80,
      tokens_output: 65,
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async analyzeSkillGap(
    payload: SkillGapUpstreamRequest,
  ): Promise<SkillGapUpstreamResponse> {
    const completedCount = payload.completed_topics.length;
    const inProgressCount = payload.in_progress_topics.length;
    const readiness = Math.min(95, 25 + completedCount * 18 + inProgressCount * 8);

    return {
      target_role: payload.target_role,
      current_strengths:
        completedCount > 0
          ? payload.completed_topics.slice(0, 4)
          : ["Consistent learning habit", "Foundational problem breakdown"],
      priority_gaps: [
        {
          skill: `${payload.target_role} System Patterns`,
          gap_level: completedCount >= 2 ? "medium" : "high",
          recommended_action: "Complete one guided course module and pass its assessment.",
        },
        {
          skill: "Testing & Edge-Case Validation",
          gap_level: "medium",
          recommended_action: "Review mistakes using Explain My Mistake after each quiz.",
        },
      ],
      readiness_score_percent: readiness,
      tokens_input: 65,
      tokens_output: 75,
      model_used: this.model,
      provider_used: this.provider,
    };
  }

  public async progressInsights(
    payload: ProgressInsightsUpstreamRequest,
  ): Promise<ProgressInsightsUpstreamResponse> {
    const assessmentNote =
      payload.assessment_average_percent !== null &&
      payload.assessment_average_percent !== undefined
        ? `Assessment average is ${payload.assessment_average_percent}%.`
        : "Take your first lesson quiz to establish an assessment baseline.";

    return {
      summary: `You have ${payload.active_courses_count} active and ${payload.completed_courses_count} completed courses at ${payload.average_progress_percent}% average progress. ${assessmentNote}`,
      strengths:
        payload.recent_topics.length > 0
          ? payload.recent_topics.slice(0, 3)
          : ["Steady enrollment momentum"],
      recommended_actions: [
        "Finish your highest-progress lesson to lock in completion credit.",
        "Use Beginner/Intermediate Topic Explainer before starting harder lessons.",
      ],
      tokens_input: 60,
      tokens_output: 70,
      model_used: this.model,
      provider_used: this.provider,
    };
  }
}
