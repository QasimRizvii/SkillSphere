import { z } from "zod";
import { paginationQuerySchema } from "./common.js";

export const courseLevelSchema = z.enum(["beginner", "intermediate", "advanced", "all_levels"]);
export const lessonTypeSchema = z.enum([
  "video",
  "article",
  "quiz",
  "resource",
  "assignment",
  "live",
]);
export const courseCurrencySchema = z.enum(["INR", "USD"]);

export const coursePricingSchema = z
  .object({
    isFree: z.boolean(),
    amount: z.preprocess(
      (raw) => {
        if (typeof raw === "string") {
          const trimmed = raw.trim();
          if (trimmed === "") return Number.NaN;
          return Number(trimmed);
        }
        return raw;
      },
      z
        .number({
          required_error: "Course price is required",
          invalid_type_error: "Course price must be a valid number",
        })
        .finite("Course price must be a valid number")
        .min(0, "Price cannot be negative")
        .max(500000, "Price is too high")
        .refine(
          (val) => Math.abs(Math.round(val * 100) - val * 100) < 1e-6,
          "Price supports at most 2 decimal places",
        ),
    ),
    discountPercent: z.coerce.number().int().min(0).max(90).optional().default(0),
    currency: courseCurrencySchema.default("INR"),
  })
  .strict()
  .refine((value) => (value.isFree ? value.amount === 0 : value.amount > 0), {
    message: "Free courses must have amount 0; paid courses require an amount greater than 0",
    path: ["amount"],
  });

export const courseCatalogQuerySchema = paginationQuerySchema
  .extend({
    q: z.string().trim().max(120).optional().default(""),
    category: z.string().trim().max(80).optional().default("all"),
    level: z
      .enum(["all", "beginner", "intermediate", "advanced", "all_levels"])
      .optional()
      .default("all"),
    language: z.string().trim().max(40).optional().default("all"),
    priceType: z.enum(["all", "free", "paid"]).optional().default("all"),
    sort: z
      .enum(["newest", "popular", "rating", "price_asc", "price_desc"])
      .optional()
      .default("newest"),
  })
  .strict();

export const courseCertificateSettingsSchema = z
  .object({
    requireAllMandatoryLessons: z.boolean().optional().default(true),
    requireAllQuizzesPassed: z.boolean().optional().default(true),
    minimumQuizPassingPercent: z.coerce.number().int().min(1).max(100).optional().default(70),
    requireFinalAssessment: z.boolean().optional().default(false),
    finalAssessmentLessonId: z.string().trim().max(80).nullable().optional().default(null),
  })
  .strict();

export const createCourseSchema = z
  .object({
    title: z.string().trim().min(5, "Course title must be at least 5 characters").max(140),
    subtitle: z.string().trim().min(10, "Subtitle must be at least 10 characters").max(240),
    description: z.string().trim().min(30, "Description must be at least 30 characters").max(5000),
    categoryId: z.string().trim().min(1, "Category is required").max(80),
    level: courseLevelSchema.optional().default("beginner"),
    language: z.string().trim().min(2, "Language is required").max(40).default("English"),
    pricing: coursePricingSchema,
    certificateSettings: courseCertificateSettingsSchema.optional(),
    learningOutcomes: z.array(z.string().trim().min(3).max(200)).max(12).optional().default([]),
    prerequisites: z.array(z.string().trim().min(2).max(200)).max(10).optional().default([]),
    tags: z.array(z.string().trim().min(2).max(40)).max(10).optional().default([]),
    promoVideoMeta: z
      .object({
        durationSeconds: z.coerce.number().int().min(0).max(1800).optional(),
        aspectRatio: z.string().trim().max(20).optional(),
        notes: z.string().trim().max(300).optional(),
      })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

export const updateCourseSchema = createCourseSchema.partial().strict();

export const courseLessonInputSchema = z
  .object({
    lessonId: z.string().trim().min(1).max(80).optional(),
    title: z.string().trim().min(3, "Lesson title must be at least 3 characters").max(140),
    description: z.string().trim().max(1000).optional().default(""),
    type: lessonTypeSchema,
    durationMinutes: z.coerce.number().int().min(1, "Duration must be at least 1 minute").max(600),
    isFreePreview: z.boolean().default(false),
    isMandatory: z.boolean().optional().default(true),
    mediaAssetKey: z.string().trim().max(255).nullable().optional().default(null),
    captionsVtt: z.string().trim().max(20000).nullable().optional().default(null),
    order: z.coerce.number().int().min(0).max(500),
  })
  .strict();

export const courseSectionInputSchema = z
  .object({
    sectionId: z.string().trim().min(1).max(80).optional(),
    title: z.string().trim().min(3, "Section title must be at least 3 characters").max(140),
    description: z.string().trim().max(600).optional().default(""),
    order: z.coerce.number().int().min(0).max(100),
    lessons: z.array(courseLessonInputSchema).max(50).default([]),
  })
  .strict();

export const updateCourseCurriculumSchema = z
  .object({
    sections: z.array(courseSectionInputSchema).min(1, "At least one section is required").max(30),
  })
  .strict();

export const submitCourseSchema = z.object({}).strict();

export const adminCreateCategorySchema = z
  .object({
    name: z.string().trim().min(2, "Category name is required").max(80),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only")
      .optional(),
    description: z.string().trim().min(5, "Description is required").max(400),
    icon: z.string().trim().min(1).max(40).optional().default("BookOpen"),
    parentId: z.string().trim().max(80).nullable().optional().default(null),
    isActive: z.boolean().optional().default(true),
    displayOrder: z.coerce.number().int().min(0).max(500).optional().default(0),
  })
  .strict();

export const adminUpdateCategorySchema = adminCreateCategorySchema.partial().strict();

export const adminDeleteCategoryQuerySchema = z
  .object({
    reassignToId: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const adminCoursesQuerySchema = paginationQuerySchema
  .extend({
    status: z
      .enum(["all", "draft", "pending_review", "published", "rejected", "suspended", "archived"])
      .optional()
      .default("all"),
    q: z.string().trim().max(120).optional().default(""),
  })
  .strict();

export const adminCourseModerationSchema = z
  .object({
    action: z.enum(["publish", "reject", "suspend", "restore", "unpublish", "archive"]),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .strict()
  .refine(
    (payload) =>
      payload.action === "publish" ||
      payload.action === "restore" ||
      payload.action === "unpublish" ||
      payload.action === "archive" ||
      payload.notes.trim().length >= 10,
    {
      message:
        "Detailed moderation notes (minimum 10 characters) are required to reject or suspend",
      path: ["notes"],
    },
  );

export const createCourseReportSchema = z
  .object({
    reason: z.enum([
      "inaccurate_content",
      "copyright",
      "spam_or_scam",
      "inappropriate",
      "broken_media",
      "other",
    ]),
    details: z.string().trim().min(10, "Please describe the issue (min 10 characters)").max(1000),
  })
  .strict();

export const adminCourseReportsQuerySchema = paginationQuerySchema
  .extend({
    status: z.enum(["all", "open", "resolved", "dismissed"]).optional().default("all"),
  })
  .strict();

export const adminResolveCourseReportSchema = z
  .object({
    status: z.enum(["resolved", "dismissed"]),
    resolutionNotes: z.string().trim().min(5, "Resolution notes are required").max(1000),
  })
  .strict();

export type CourseCatalogQuery = z.infer<typeof courseCatalogQuerySchema>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type UpdateCourseCurriculumInput = z.infer<typeof updateCourseCurriculumSchema>;
export type AdminCreateCategoryInput = z.infer<typeof adminCreateCategorySchema>;
export type AdminUpdateCategoryInput = z.infer<typeof adminUpdateCategorySchema>;
export type AdminDeleteCategoryQuery = z.infer<typeof adminDeleteCategoryQuerySchema>;
export type AdminCoursesQuery = z.infer<typeof adminCoursesQuerySchema>;
export type AdminCourseModerationInput = z.infer<typeof adminCourseModerationSchema>;
export type CreateCourseReportInput = z.infer<typeof createCourseReportSchema>;
export type AdminCourseReportsQuery = z.infer<typeof adminCourseReportsQuerySchema>;
export type AdminResolveCourseReportInput = z.infer<typeof adminResolveCourseReportSchema>;
