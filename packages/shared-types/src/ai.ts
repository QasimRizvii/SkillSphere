export type AiPlanTier = "free" | "pro";

export type AiFeatureType =
  | "tutor"
  | "roadmap"
  | "quiz_generate"
  | "assessment_assist"
  | "recommendations"
  | "skill_gap"
  | "progress_insights"
  | "topic_explain"
  | "study_plan";

export type TopicDifficulty = "beginner" | "intermediate" | "advanced";

export interface AiQuotaSummaryDto {
  tier: AiPlanTier;
  dailyRequestLimit: number;
  dailyRequestsUsed: number;
  dailyRequestsRemaining: number;
  dailyTokenLimit: number;
  dailyTokensUsed: number;
  dailyTokensRemaining: number;
  monthlyRequestLimit: number;
  monthlyRequestsUsed: number;
  maxInputChars: number;
  maxOutputTokens: number;
}

export interface AiCitationDto {
  sourceTitle: string;
  snippet: string;
}

export interface AiTutorMessageDto {
  role: "user" | "assistant";
  content: string;
  citations?: AiCitationDto[];
  createdAt: string;
}

export interface AiTutorChatResponseDto {
  reply: string;
  citations: AiCitationDto[];
  provider: string;
  model: string;
  cached: boolean;
  tokensInput: number;
  tokensOutput: number;
  quota: AiQuotaSummaryDto;
}

export interface LearningPlanMilestoneDto {
  stepNumber: number;
  title: string;
  description: string;
  estimatedHours: number;
  recommendedCourseIds: string[];
  completed: boolean;
}

export interface StudyScheduleBlockDto {
  dayLabel: string;
  focusTopic: string;
  durationMinutes: number;
}

export interface LearningPlanDto {
  id: string;
  userId: string;
  goal: string;
  targetRole: string;
  currentLevel: TopicDifficulty;
  weeklyHours: number;
  summary: string;
  milestones: LearningPlanMilestoneDto[];
  studySchedule: StudyScheduleBlockDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AiGeneratedQuizDraftQuestionDto {
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export interface AiGeneratedQuizDraftDto {
  title: string;
  description: string;
  passingScorePercent: number;
  questions: AiGeneratedQuizDraftQuestionDto[];
  provider: string;
  model: string;
  tokensInput: number;
  tokensOutput: number;
}

export interface TopicExplanationDto {
  topic: string;
  difficulty: TopicDifficulty;
  explanation: string;
  keyTakeaways: string[];
  examples: string[];
  nextSteps: string[];
  cached: boolean;
  provider: string;
  model: string;
}

export interface CourseRecommendationDto {
  courseId: string;
  slug: string;
  title: string;
  subtitle: string;
  reason: string;
  matchScore: number;
  pricing: {
    isFree: boolean;
    amount: number;
    currency: "INR" | "USD";
  };
}

export interface SkillGapItemDto {
  skill: string;
  gapLevel: "low" | "medium" | "high";
  recommendedAction: string;
}

export interface SkillGapReportDto {
  targetRole: string;
  currentStrengths: string[];
  priorityGaps: SkillGapItemDto[];
  readinessScorePercent: number;
}

export interface ProgressInsightDto {
  summary: string;
  activeCoursesCount: number;
  completedCoursesCount: number;
  averageProgressPercent: number;
  assessmentAveragePercent: number | null;
  strengths: string[];
  recommendedActions: string[];
}

export interface AiInsightsPayloadDto {
  skillGap: SkillGapReportDto;
  progressInsights: ProgressInsightDto;
  provider: string;
  model: string;
  cached: boolean;
}

export interface AiAssessmentAssistDto {
  mode: "hint" | "explain_mistake";
  lessonId: string;
  guidance: string;
  keyConcepts: string[];
  provider: string;
  model: string;
}

