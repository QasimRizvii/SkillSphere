import { z } from "zod";

export const enrollCourseSchema = z.object({}).strict();

export const updateLessonProgressSchema = z
  .object({
    lastPositionSeconds: z.coerce.number().int().min(0).max(86400).optional(),
    videoDurationSeconds: z.coerce.number().int().min(1).max(86400).optional(),
    watchedSecondsDelta: z.coerce.number().int().min(0).max(3600).optional(),
    markCompleted: z.boolean().optional(),
  })
  .strict();

export const quizQuestionInputSchema = z
  .object({
    questionId: z.string().trim().min(1).max(80).optional(),
    prompt: z.string().trim().min(5, "Question prompt must be at least 5 characters").max(500),
    options: z
      .array(z.string().trim().min(1, "Option cannot be empty").max(240))
      .min(2, "Provide at least 2 options")
      .max(6, "Maximum 6 options allowed"),
    correctOptionIndex: z.coerce.number().int().min(0).max(5),
    explanation: z.string().trim().max(500).optional().default(""),
  })
  .strict()
  .refine((q) => q.correctOptionIndex < q.options.length, {
    message: "correctOptionIndex must match one of the provided options",
    path: ["correctOptionIndex"],
  });

export const upsertAssessmentSchema = z
  .object({
    title: z.string().trim().min(3, "Quiz title must be at least 3 characters").max(140),
    description: z.string().trim().max(600).optional().default(""),
    passingScorePercent: z.coerce.number().int().min(1).max(100).default(70),
    maxAttempts: z.coerce.number().int().min(1).max(50).nullable().optional().default(null),
    questions: z
      .array(quizQuestionInputSchema)
      .min(1, "Quiz must include at least one question")
      .max(50),
  })
  .strict();

export const assessmentAnswerItemSchema = z
  .object({
    questionId: z.string().trim().min(1).max(80),
    selectedOptionIndex: z.coerce.number().int().min(0).max(5),
  })
  .strict();

export const submitAssessmentAttemptSchema = z
  .object({
    answers: z.array(assessmentAnswerItemSchema).min(1, "Submit at least one answer").max(50),
  })
  .strict();

export type UpdateLessonProgressInput = z.infer<typeof updateLessonProgressSchema>;
export type UpsertAssessmentInput = z.infer<typeof upsertAssessmentSchema>;
export type SubmitAssessmentAttemptInput = z.infer<typeof submitAssessmentAttemptSchema>;
