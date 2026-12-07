import type {
  AiAssessmentAssistApiResponse,
  AiGeneratedQuizDraftApiResponse,
  AiQuotaApiResponse,
  AiRecommendationsApiResponse,
  AiTutorChatApiResponse,
  LearningPlanApiResponse,
  LearningPlansListApiResponse,
  TopicExplanationApiResponse,
} from "@skillsphere/api-contracts";
import type {
  AiAssessmentAssistDto,
  AiGeneratedQuizDraftDto,
  AiInsightsPayloadDto,
  AiQuotaSummaryDto,
  AiTutorChatResponseDto,
  CourseRecommendationDto,
  LearningPlanDto,
  TopicExplanationDto,
} from "@skillsphere/shared-types";
import type {
  AiTutorChatInput,
  AssessmentAssistInput,
  ExplainTopicInput,
  GenerateQuizDraftInput,
  GenerateRoadmapInput,
} from "@skillsphere/validation";
import { apiClient } from "@/services/apiClient";

const AI_REQUEST_TIMEOUT_MS = 25_000;

export async function getAiQuota(): Promise<AiQuotaSummaryDto> {
  const response = await apiClient.get<AiQuotaApiResponse>("/ai/quota");
  if (!response.data.data?.quota) {
    throw new Error("AI quota response was empty");
  }
  return response.data.data.quota;
}

export async function sendTutorMessage(input: AiTutorChatInput): Promise<AiTutorChatResponseDto> {
  const response = await apiClient.post<AiTutorChatApiResponse>("/ai/tutor/chat", input, {
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  if (!response.data.data) {
    throw new Error("AI tutor response was empty");
  }
  return response.data.data;
}

export async function generateLearningRoadmap(
  input: GenerateRoadmapInput,
): Promise<LearningPlanDto> {
  const response = await apiClient.post<LearningPlanApiResponse>("/ai/roadmaps", input, {
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  if (!response.data.data?.plan) {
    throw new Error("Learning plan response was empty");
  }
  return response.data.data.plan;
}

export async function listMyLearningRoadmaps(): Promise<LearningPlanDto[]> {
  const response = await apiClient.get<LearningPlansListApiResponse>("/ai/roadmaps/me");
  return response.data.data?.plans ?? [];
}

export async function explainTopic(input: ExplainTopicInput): Promise<TopicExplanationDto> {
  const response = await apiClient.post<TopicExplanationApiResponse>("/ai/topics/explain", input, {
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  if (!response.data.data?.explanation) {
    throw new Error("Topic explanation response was empty");
  }
  return response.data.data.explanation;
}

export async function requestAssessmentAssist(
  input: AssessmentAssistInput,
): Promise<AiAssessmentAssistDto> {
  const response = await apiClient.post<AiAssessmentAssistApiResponse>(
    "/ai/assessments/assist",
    input,
    { timeout: AI_REQUEST_TIMEOUT_MS },
  );
  if (!response.data.data?.assist) {
    throw new Error("Assessment assistance response was empty");
  }
  return response.data.data.assist;
}

export async function getCourseRecommendations(): Promise<{
  recommendations: CourseRecommendationDto[];
  provider: string;
  model: string;
  cached: boolean;
}> {
  const response = await apiClient.get<AiRecommendationsApiResponse>("/ai/recommendations", {
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  if (!response.data.data) {
    throw new Error("Course recommendations response was empty");
  }
  return response.data.data;
}

export async function getLearningInsights(targetRole?: string): Promise<AiInsightsPayloadDto> {
  const response = await apiClient.get<{
    success: boolean;
    message: string;
    data: { insights: AiInsightsPayloadDto } | null;
  }>("/ai/insights", {
    params: targetRole ? { targetRole } : undefined,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
  if (!response.data.data?.insights) {
    throw new Error("Learning insights response was empty");
  }
  return response.data.data.insights;
}

export async function generateTeacherQuizDraft(
  input: GenerateQuizDraftInput,
): Promise<AiGeneratedQuizDraftDto> {
  const response = await apiClient.post<AiGeneratedQuizDraftApiResponse>(
    "/teacher/ai/generate-quiz",
    input,
    { timeout: AI_REQUEST_TIMEOUT_MS },
  );
  if (!response.data.data?.draft) {
    throw new Error("Quiz draft response was empty");
  }
  return response.data.data.draft;
}

export async function generateAdminQuizDraft(
  input: GenerateQuizDraftInput,
): Promise<AiGeneratedQuizDraftDto> {
  const response = await apiClient.post<AiGeneratedQuizDraftApiResponse>(
    "/admin/ai/generate-quiz",
    input,
    { timeout: AI_REQUEST_TIMEOUT_MS },
  );
  if (!response.data.data?.draft) {
    throw new Error("Quiz draft response was empty");
  }
  return response.data.data.draft;
}
