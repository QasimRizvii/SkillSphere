import { z } from "zod";
import { emailSchema, fullNameSchema } from "./auth.js";

export function sanitizeCmsPlainText(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/javascript:/gi, "")
    .replace(/\son\w+\s*=/gi, "")
    .trim();
}

const cleanText = (min: number, max: number) =>
  z.string().transform(sanitizeCmsPlainText).pipe(z.string().min(min).max(max));

export const createContactSubmissionSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    category: z.enum(["learner", "teacher", "institution", "general"]).default("general"),
    subject: cleanText(3, 140).optional(),
    message: cleanText(15, 4000),
  })
  .strict();

export const updateContactSubmissionSchema = z
  .object({
    status: z.enum(["open", "in_progress", "resolved"]),
    resolutionNotes: cleanText(0, 1000).default(""),
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
    reason: cleanText(0, 300).optional(),
  })
  .strict();

export const updateUserRoleSchema = z
  .object({
    adminRole: z.enum(["none", "admin", "owner"]),
    teacherApproved: z.boolean().optional(),
  })
  .strict();

export const updateCertificateStatusSchema = z
  .object({
    isValid: z.boolean(),
    reason: cleanText(0, 300).optional(),
  })
  .strict();

export const updateInstitutionalInquirySchema = z
  .object({
    status: z.enum(["new", "contacted", "closed"]),
  })
  .strict();

export const platformCmsFaqItemSchema = z
  .object({
    question: cleanText(4, 240),
    answer: cleanText(10, 1200),
  })
  .strict();

export const updatePlatformCmsSchema = z
  .object({
    heroEyebrow: cleanText(2, 80),
    heroTitle: cleanText(5, 160),
    heroSubtitle: cleanText(10, 500),
    heroPrimaryCtaLabel: cleanText(2, 60),
    heroSecondaryCtaLabel: cleanText(2, 60),
    noticeBannerEnabled: z.boolean(),
    noticeBannerText: cleanText(0, 400),
    pricingNote: cleanText(0, 300),
    footerTagline: cleanText(5, 220),
    faqItems: z.array(platformCmsFaqItemSchema).max(20),
  })
  .strict();

export const updatePlatformSettingsSchema = z
  .object({
    siteName: cleanText(2, 60),
    tagline: cleanText(2, 120),
    supportEmail: emailSchema,
    maintenanceMode: z.boolean(),
    maintenanceMessage: cleanText(0, 400),
    allowRegistration: z.boolean(),
    allowTeacherApplications: z.boolean(),
    freeDailyAiLimit: z.coerce.number().int().min(1).max(1000),
    proDailyAiLimit: z.coerce.number().int().min(1).max(5000),
  })
  .strict();

export const ownerUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  role: z.enum(["all", "student", "teacher", "admin", "owner"]).optional().default("all"),
  status: z.enum(["all", "active", "suspended"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const ownerAuditLogsQuerySchema = z.object({
  action: z.string().trim().max(80).optional().default(""),
  status: z.enum(["all", "success", "denied", "failure"]).optional().default("all"),
  targetType: z.string().trim().max(60).optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

export type CreateContactSubmissionInput = z.infer<typeof createContactSubmissionSchema>;
export type UpdateContactSubmissionInput = z.infer<typeof updateContactSubmissionSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UpdateCertificateStatusInput = z.infer<typeof updateCertificateStatusSchema>;
export type UpdateInstitutionalInquiryInput = z.infer<typeof updateInstitutionalInquirySchema>;
export type UpdatePlatformCmsInput = z.infer<typeof updatePlatformCmsSchema>;
export type UpdatePlatformSettingsInput = z.infer<typeof updatePlatformSettingsSchema>;
