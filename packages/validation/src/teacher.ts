import { z } from "zod";
import { paginationQuerySchema } from "./common.js";

const currentMaxYear = new Date().getFullYear() + 1;

const optionalHttpUrlSchema = z
  .union([
    z
      .string()
      .trim()
      .url("Must be a valid http or https URL")
      .max(300)
      .refine((value) => /^https?:\/\//i.test(value), {
        message: "URL must use http or https",
      }),
    z.literal(""),
    z.null(),
  ])
  .optional();

export const qualificationItemSchema = z
  .object({
    title: z.string().trim().min(2, "Qualification title is required").max(120),
    institution: z.string().trim().min(2, "Institution name is required").max(120),
    year: z.coerce.number().int().min(1950).max(currentMaxYear),
  })
  .strict();

export const teachingExperienceItemSchema = z
  .object({
    role: z.string().trim().min(2, "Role title is required").max(120),
    organization: z.string().trim().min(2, "Organization name is required").max(120),
    startYear: z.coerce.number().int().min(1950).max(currentMaxYear),
    endYear: z.coerce
      .number()
      .int()
      .min(1950)
      .max(currentMaxYear)
      .nullable()
      .optional()
      .default(null),
    description: z.string().trim().max(500).optional().default(""),
  })
  .strict()
  .refine((item) => item.endYear === null || item.endYear >= item.startYear, {
    message: "End year cannot be earlier than start year",
    path: ["endYear"],
  });

export const verificationDocumentTypeSchema = z.enum([
  "id_proof",
  "degree",
  "certificate",
  "cv",
  "other",
]);

export const upsertTeacherApplicationSchema = z
  .object({
    headline: z.string().trim().min(5, "Headline must be at least 5 characters").max(140),
    bio: z.string().trim().min(30, "Bio must be at least 30 characters").max(2000),
    expertiseAreas: z
      .array(z.string().trim().min(2).max(60))
      .min(1, "Select or add at least one area of expertise")
      .max(10, "Maximum 10 expertise areas"),
    languages: z
      .array(z.string().trim().min(2).max(40))
      .min(1, "Add at least one teaching language")
      .max(10, "Maximum 10 languages"),
    yearsOfExperience: z.coerce.number().int().min(0).max(60),
    qualifications: z.array(qualificationItemSchema).max(10).default([]),
    experience: z.array(teachingExperienceItemSchema).max(10).default([]),
    portfolioUrl: optionalHttpUrlSchema,
    linkedinUrl: optionalHttpUrlSchema,
  })
  .strict();

export const submitTeacherApplicationSchema = z.object({}).strict();

export const adminReviewActionSchema = z
  .object({
    action: z.enum(["approve", "reject", "request_changes", "start_review"]),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .strict()
  .refine(
    (payload) =>
      payload.action === "approve" ||
      payload.action === "start_review" ||
      payload.notes.trim().length >= 10,
    {
      message:
        "Detailed review notes (minimum 10 characters) are required when requesting changes or rejecting",
      path: ["notes"],
    },
  );

export const adminTeacherApplicationsQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum([
      "all",
      "draft",
      "submitted",
      "under_review",
      "changes_requested",
      "approved",
      "rejected",
    ])
    .optional()
    .default("all"),
  search: z.string().trim().max(100).optional().default(""),
});

export type UpsertTeacherApplicationInput = z.infer<typeof upsertTeacherApplicationSchema>;
export type AdminReviewActionInput = z.infer<typeof adminReviewActionSchema>;
export type AdminTeacherApplicationsQuery = z.infer<typeof adminTeacherApplicationsQuerySchema>;
