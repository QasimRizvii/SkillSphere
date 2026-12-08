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

export const quizQuestionTypeSchema = z.enum([
  "single_choice",
  "multiple_select",
  "true_false",
  "short_answer",
]);

export const quizQuestionInputSchema = z
  .object({
    questionId: z.string().trim().min(1).max(80).optional(),
    type: quizQuestionTypeSchema.optional().default("single_choice"),
    prompt: z.string().trim().min(5, "Question prompt must be at least 5 characters").max(500),
    options: z
      .array(z.string().trim().min(1, "Option cannot be empty").max(240))
      .max(6, "Maximum 6 options allowed")
      .optional()
      .default([]),
    correctOptionIndex: z.coerce.number().int().min(0).max(5).optional().default(0),
    correctOptionIndices: z.array(z.coerce.number().int().min(0).max(5)).max(6).optional(),
    acceptedAnswers: z
      .array(z.string().trim().min(1, "Accepted answer cannot be empty").max(240))
      .max(10, "Maximum 10 accepted answers allowed")
      .optional(),
    explanation: z.string().trim().max(500).optional().default(""),
  })
  .strict()
  .superRefine((q, ctx) => {
    const qType = q.type ?? "single_choice";
    if (qType === "short_answer") {
      if (!q.acceptedAnswers || q.acceptedAnswers.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Provide at least 1 accepted answer for short-answer questions",
          path: ["acceptedAnswers"],
        });
      }
      return;
    }

    if (qType === "true_false") {
      if (q.options.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "True / False questions must have exactly 2 options",
          path: ["options"],
        });
      }
      if (q.correctOptionIndex >= q.options.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "correctOptionIndex must match one of the provided options",
          path: ["correctOptionIndex"],
        });
      }
      return;
    }

    if (q.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide at least 2 options",
        path: ["options"],
      });
      return;
    }

    if (qType === "multiple_select") {
      const indices = q.correctOptionIndices ?? [];
      if (indices.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select at least 1 correct option for multiple-select questions",
          path: ["correctOptionIndices"],
        });
        return;
      }
      if (indices.some((idx) => idx < 0 || idx >= q.options.length)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Every correctOptionIndices value must match a provided option",
          path: ["correctOptionIndices"],
        });
      }
      return;
    }

    if (q.correctOptionIndex < 0 || q.correctOptionIndex >= q.options.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "correctOptionIndex must match one of the provided options",
        path: ["correctOptionIndex"],
      });
    }
  });

export const upsertAssessmentSchema = z
  .object({
    title: z.string().trim().min(3, "Quiz title must be at least 3 characters").max(140),
    description: z.string().trim().max(600).optional().default(""),
    passingScorePercent: z.coerce.number().int().min(1).max(100).default(70),
    maxAttempts: z.coerce.number().int().min(1).max(50).nullable().optional().default(null),
    timeLimitMinutes: z.coerce.number().int().min(1).max(300).nullable().optional().default(null),
    questions: z
      .array(quizQuestionInputSchema)
      .min(1, "Quiz must include at least one question")
      .max(50),
  })
  .strict();

export const assessmentAnswerItemSchema = z
  .object({
    questionId: z.string().trim().min(1).max(80),
    selectedOptionIndex: z.coerce.number().int().min(0).max(5).optional(),
    selectedOptionIndices: z.array(z.coerce.number().int().min(0).max(5)).max(6).optional(),
    shortAnswerText: z.string().trim().max(500).optional(),
  })
  .strict();

export const submitAssessmentAttemptSchema = z
  .object({
    answers: z.array(assessmentAnswerItemSchema).min(1, "Submit at least one answer").max(50),
    startedAt: z.string().datetime().optional(),
    durationSeconds: z.coerce.number().int().min(0).max(86400).optional(),
  })
  .strict();

export const upsertAssignmentSchema = z
  .object({
    title: z.string().trim().min(3, "Assignment title must be at least 3 characters").max(140),
    instructions: z
      .string()
      .trim()
      .min(10, "Provide clear assignment instructions (at least 10 characters)")
      .max(5000),
    dueAt: z.string().datetime().nullable().optional().default(null),
    maxPoints: z.coerce.number().int().min(1).max(1000).default(100),
    allowFileUpload: z.boolean().optional().default(true),
    allowTextSubmission: z.boolean().optional().default(true),
  })
  .strict()
  .refine((data) => data.allowFileUpload || data.allowTextSubmission, {
    message: "Enable either text submission, file upload, or both",
    path: ["allowTextSubmission"],
  });

export const submitAssignmentSchema = z
  .object({
    textResponse: z.string().trim().max(12000).optional().default(""),
  })
  .strict();

export const gradeAssignmentSubmissionSchema = z
  .object({
    status: z.enum(["graded", "needs_revision"]),
    score: z.coerce.number().int().min(0).max(1000).nullable().optional().default(null),
    feedback: z.string().trim().max(4000).optional().default(""),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === "graded" && data.score === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a numeric score when marking an assignment graded",
        path: ["score"],
      });
    }
  });

export type UpdateLessonProgressInput = z.infer<typeof updateLessonProgressSchema>;
export type UpsertAssessmentInput = z.infer<typeof upsertAssessmentSchema>;
export type SubmitAssessmentAttemptInput = z.infer<typeof submitAssessmentAttemptSchema>;
export type UpsertAssignmentInput = z.infer<typeof upsertAssignmentSchema>;
export type SubmitAssignmentInput = z.infer<typeof submitAssignmentSchema>;
export type GradeAssignmentSubmissionInput = z.infer<typeof gradeAssignmentSubmissionSchema>;
