import { z } from "zod";

export const topicDifficultySchema = z.enum(["beginner", "intermediate", "advanced"]);

export const aiTutorHistoryItemSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(1500),
  })
  .strict();

export const aiTutorChatSchema = z
  .object({
    message: z.string().trim().min(2, "Enter a question for the AI tutor").max(2000),
    courseId: z.string().trim().max(80).nullable().optional().default(null),
    lessonId: z.string().trim().max(80).nullable().optional().default(null),
    history: z.array(aiTutorHistoryItemSchema).max(6).optional().default([]),
  })
  .strict();

export const generateRoadmapSchema = z
  .object({
    goal: z.string().trim().min(5, "Describe your learning goal").max(300),
    targetRole: z.string().trim().min(2, "Target role is required").max(120),
    currentLevel: topicDifficultySchema.default("beginner"),
    weeklyHours: z.coerce.number().int().min(1).max(60).default(6),
  })
  .strict();

export const explainTopicSchema = z
  .object({
    topic: z.string().trim().min(2, "Topic name is required").max(200),
    difficulty: topicDifficultySchema.default("beginner"),
    contextCourseId: z.string().trim().max(80).nullable().optional().default(null),
  })
  .strict();

export const assessmentAssistSchema = z
  .object({
    courseId: z.string().trim().min(1).max(80),
    lessonId: z.string().trim().min(1).max(80),
    questionId: z.string().trim().min(1).max(80),
    mode: z.enum(["hint", "explain_mistake"]),
    attemptId: z.string().trim().max(80).nullable().optional().default(null),
  })
  .strict();

export const generateQuizDraftSchema = z
  .object({
    courseId: z.string().trim().min(1).max(80),
    lessonId: z.string().trim().min(1).max(80),
    topicFocus: z.string().trim().max(200).optional().default(""),
    questionCount: z.coerce.number().int().min(1).max(10).default(5),
    difficulty: topicDifficultySchema.default("intermediate"),
  })
  .strict();

export const aiInsightsQuerySchema = z
  .object({
    targetRole: z.string().trim().max(120).optional().default("Full-Stack Engineer"),
  })
  .strict();

export type AiTutorChatInput = z.infer<typeof aiTutorChatSchema>;
export type GenerateRoadmapInput = z.infer<typeof generateRoadmapSchema>;
export type ExplainTopicInput = z.infer<typeof explainTopicSchema>;
export type AssessmentAssistInput = z.infer<typeof assessmentAssistSchema>;
export type GenerateQuizDraftInput = z.infer<typeof generateQuizDraftSchema>;
export type AiInsightsQuery = z.infer<typeof aiInsightsQuerySchema>;

