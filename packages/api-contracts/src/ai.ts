import type {
  AiAssessmentAssistDto,
  AiGeneratedQuizDraftDto,
  AiInsightsPayloadDto,
  AiQuotaSummaryDto,
  AiTutorChatResponseDto,
  ApiResponse,
  CourseRecommendationDto,
  LearningPlanDto,
  TopicExplanationDto,
} from "@skillsphere/shared-types";
import { API_V1_PREFIX } from "./health.js";

export const AI_ENDPOINTS = {
  quota: `${API_V1_PREFIX}/ai/quota`,
  tutorChat: `${API_V1_PREFIX}/ai/tutor/chat`,
  roadmaps: `${API_V1_PREFIX}/ai/roadmaps`,
  myRoadmaps: `${API_V1_PREFIX}/ai/roadmaps/me`,
  explainTopic: `${API_V1_PREFIX}/ai/topics/explain`,
  assessmentAssist: `${API_V1_PREFIX}/ai/assessments/assist`,
  recommendations: `${API_V1_PREFIX}/ai/recommendations`,
  insights: `${API_V1_PREFIX}/ai/insights`,
} as const;

export const TEACHER_AI_ENDPOINTS = {
  generateQuiz: `${API_V1_PREFIX}/teacher/ai/generate-quiz`,
} as const;

export const ADMIN_AI_ENDPOINTS = {
  generateQuiz: `${API_V1_PREFIX}/admin/ai/generate-quiz`,
} as const;

export type AiQuotaApiResponse = ApiResponse<{ quota: AiQuotaSummaryDto }>;
export type AiTutorChatApiResponse = ApiResponse<AiTutorChatResponseDto>;
export type LearningPlanApiResponse = ApiResponse<{ plan: LearningPlanDto }>;
export type LearningPlansListApiResponse = ApiResponse<{ plans: LearningPlanDto[] }>;
export type TopicExplanationApiResponse = ApiResponse<{ explanation: TopicExplanationDto }>;
export type AiAssessmentAssistApiResponse = ApiResponse<{ assist: AiAssessmentAssistDto }>;
export type AiRecommendationsApiResponse = ApiResponse<{
  recommendations: CourseRecommendationDto[];
  provider: string;
  model: string;
  cached: boolean;
}>;
export type AiInsightsApiResponse = ApiResponse<{ insights: AiInsightsPayloadDto }>;
export type AiGeneratedQuizDraftApiResponse = ApiResponse<{ draft: AiGeneratedQuizDraftDto }>;
