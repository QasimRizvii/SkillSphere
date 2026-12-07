import { z } from "zod";
import { emailSchema, fullNameSchema, passwordSchema } from "./auth.js";

const ADMIN_PERMISSIONS = [
  "analytics:read",
  "website:manage",
  "courses:manage",
  "students:manage",
  "teachers:manage",
  "features:manage",
  "ai:manage",
  "finance:manage",
  "marketing:manage",
  "settings:manage",
  "security:manage",
  "system:manage",
] as const;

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

const adminPermissionSchema = z.enum(ADMIN_PERMISSIONS);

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
    adminRole: z.enum(["none", "admin", "super_admin"]),
    adminPermissions: z.array(adminPermissionSchema).max(20).optional(),
    teacherApproved: z.boolean().optional(),
  })
  .strict();

export const createAdminAccountSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    adminRole: z.enum(["admin", "super_admin"]).default("admin"),
    adminPermissions: z.array(adminPermissionSchema).max(20).optional().default(["analytics:read"]),
  })
  .strict();

export const updateUserAiQuotaSchema = z
  .object({
    customDailyAiLimit: z.coerce.number().int().min(1).max(10000).nullable(),
  })
  .strict();

export const updateTeacherCommissionSchema = z
  .object({
    customCommissionPercent: z.coerce.number().min(0).max(95).nullable(),
  })
  .strict();

export const updateCourseDiscountSchema = z
  .object({
    discountPercent: z.coerce.number().int().min(0).max(90),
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
    adminNotes: cleanText(0, 1000).optional(),
  })
  .strict();

export const adminCourseActionSchema = z
  .object({
    notes: cleanText(0, 400).optional(),
  })
  .strict();

export const updateUserEnrollmentStatusSchema = z
  .object({
    status: z.enum(["active", "revoked"]),
    reason: cleanText(0, 300).optional(),
  })
  .strict();

export const broadcastNotificationSchema = z
  .object({
    target: z.enum(["all", "students", "teachers", "user"]),
    userId: z.string().trim().max(120).optional(),
    title: cleanText(3, 140),
    body: cleanText(5, 500),
    link: z
      .string()
      .trim()
      .max(200)
      .refine((v) => v === "" || v.startsWith("/"), {
        message: "Link must be an internal path starting with /",
      })
      .optional(),
  })
  .strict();

export const platformCmsFaqItemSchema = z
  .object({
    question: cleanText(4, 240),
    answer: cleanText(10, 1200),
  })
  .strict();

export const platformCmsNavLinkSchema = z
  .object({
    label: cleanText(1, 50),
    to: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((v) => v.startsWith("/"), {
        message: "Navigation path must start with /",
      }),
  })
  .strict();

const optionalAssetUrlSchema = z
  .union([
    z
      .string()
      .trim()
      .max(500)
      .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v), {
        message: "URL must be an internal path or http/https URL",
      }),
    z.null(),
  ])
  .optional()
  .transform((v) => (v === "" ? null : v));

export const platformStaticPagesSchema = z
  .object({
    privacyPolicy: cleanText(20, 12000),
    termsOfService: cleanText(20, 12000),
    refundPolicy: cleanText(20, 8000),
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
    aboutHeading: cleanText(4, 160).optional(),
    aboutMission: cleanText(10, 600).optional(),
    aboutHighlights: z.array(cleanText(4, 220)).max(6).optional(),
    contactHeading: cleanText(4, 160).optional(),
    contactIntro: cleanText(10, 500).optional(),
    supportHours: cleanText(4, 140).optional(),
    navbarLinks: z.array(platformCmsNavLinkSchema).max(8).optional(),
    footerLinks: z.array(platformCmsNavLinkSchema).max(12).optional(),
    seoTitle: cleanText(3, 120).optional(),
    seoDescription: cleanText(10, 320).optional(),
    seoOgImageUrl: optionalAssetUrlSchema,
    staticPages: platformStaticPagesSchema.optional(),
  })
  .strict();

export const updatePlatformSettingsSchema = z
  .object({
    siteName: cleanText(2, 60),
    tagline: cleanText(2, 120),
    supportEmail: emailSchema,
    supportPhone: cleanText(0, 40).optional(),
    supportAddress: cleanText(0, 240).optional(),
    copyrightEntity: cleanText(0, 120).optional(),
    logoUrl: optionalAssetUrlSchema,
    faviconUrl: optionalAssetUrlSchema,
    defaultTheme: z.enum(["system", "light", "dark"]).optional(),
    accentColor: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "Accent color must be a valid hex color")
      .optional(),
    defaultCurrency: z.enum(["INR", "USD"]).optional(),
    defaultTimezone: cleanText(2, 80).optional(),
    supportedLanguages: z
      .array(z.enum(["en", "hi", "es"]))
      .min(1)
      .max(3)
      .optional(),
    maintenanceMode: z.boolean(),
    maintenanceMessage: cleanText(0, 400),
    allowRegistration: z.boolean(),
    allowTeacherApplications: z.boolean(),
    freeDailyAiLimit: z.coerce.number().int().min(1).max(1000),
    proDailyAiLimit: z.coerce.number().int().min(1).max(5000),
  })
  .strict();

export const updateFeatureFlagSchema = z
  .object({
    enabled: z.boolean(),
    rolloutPercent: z.coerce.number().int().min(0).max(100).default(100),
    allowedRoles: z
      .array(z.enum(["all", "student", "teacher", "admin"]))
      .min(1)
      .max(4)
      .default(["all"]),
    scheduledStartAt: z.string().datetime().nullable().optional().default(null),
    scheduledEndAt: z.string().datetime().nullable().optional().default(null),
    settings: z.record(z.union([z.string().max(200), z.number(), z.boolean()])).optional(),
  })
  .strict();

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/, "Coupon code can only use letters, numbers, - and _")
      .transform((value) => value.toUpperCase()),
    description: cleanText(2, 200).default(""),
    discountType: z.enum(["percent", "fixed"]),
    discountValue: z.coerce.number().positive().max(100000),
    currency: z.enum(["INR", "USD", "ALL"]).default("ALL"),
    applicableTo: z.enum(["all", "course", "subscription"]).default("all"),
    minOrderAmount: z.coerce.number().min(0).max(500000).default(0),
    maxUses: z.coerce.number().int().min(1).max(1000000).nullable().optional().default(null),
    isActive: z.boolean().default(true),
    expiresAt: z.string().datetime().nullable().optional().default(null),
  })
  .strict()
  .refine((val) => !(val.discountType === "percent" && val.discountValue > 90), {
    message: "Percentage discount cannot exceed 90%",
    path: ["discountValue"],
  });

export const updateCouponSchema = z
  .object({
    description: cleanText(2, 200).optional(),
    discountValue: z.coerce.number().positive().max(100000).optional(),
    maxUses: z.coerce.number().int().min(1).max(1000000).nullable().optional(),
    isActive: z.boolean().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .strict();

export const createMarketingCampaignSchema = z
  .object({
    name: cleanText(3, 120),
    channel: z.enum(["banner", "homepage", "email", "in_app"]),
    status: z.enum(["draft", "active", "paused", "ended"]).default("draft"),
    headline: cleanText(3, 180),
    body: cleanText(5, 1000),
    ctaLabel: cleanText(2, 50).default("Explore"),
    ctaLink: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((v) => v.startsWith("/"), { message: "CTA link must start with /" })
      .default("/courses"),
    couponCode: z
      .string()
      .trim()
      .max(32)
      .transform((v) => (v ? v.toUpperCase() : null))
      .nullable()
      .optional()
      .default(null),
    emailSubject: cleanText(0, 160).optional().default(""),
    targetAudience: z.enum(["all", "students", "teachers"]).default("all"),
    startsAt: z.string().datetime().nullable().optional().default(null),
    endsAt: z.string().datetime().nullable().optional().default(null),
  })
  .strict();

export const updateMarketingCampaignSchema = createMarketingCampaignSchema.partial().strict();

export const adminOverviewQuerySchema = z.object({
  rangeDays: z.coerce.number().int().min(7).max(90).optional().default(30),
});

export const adminUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  role: z.enum(["all", "student", "teacher", "admin", "super_admin"]).optional().default("all"),
  status: z.enum(["all", "active", "suspended"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const adminAuditLogsQuerySchema = z.object({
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
export type CreateAdminAccountInput = z.infer<typeof createAdminAccountSchema>;
export type UpdateUserAiQuotaInput = z.infer<typeof updateUserAiQuotaSchema>;
export type UpdateTeacherCommissionInput = z.infer<typeof updateTeacherCommissionSchema>;
export type UpdateCourseDiscountInput = z.infer<typeof updateCourseDiscountSchema>;
export type UpdateCertificateStatusInput = z.infer<typeof updateCertificateStatusSchema>;
export type UpdateInstitutionalInquiryInput = z.infer<typeof updateInstitutionalInquirySchema>;
export type AdminCourseActionInput = z.infer<typeof adminCourseActionSchema>;
export type UpdateUserEnrollmentStatusInput = z.infer<typeof updateUserEnrollmentStatusSchema>;
export type BroadcastNotificationInput = z.infer<typeof broadcastNotificationSchema>;
export type UpdatePlatformCmsInput = z.infer<typeof updatePlatformCmsSchema>;
export type UpdatePlatformSettingsInput = z.infer<typeof updatePlatformSettingsSchema>;
export type UpdateFeatureFlagInput = z.infer<typeof updateFeatureFlagSchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type CreateMarketingCampaignInput = z.infer<typeof createMarketingCampaignSchema>;
export type UpdateMarketingCampaignInput = z.infer<typeof updateMarketingCampaignSchema>;
