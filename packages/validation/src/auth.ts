import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address")
  .max(254, "Email address is too long");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters")
  .max(100, "Full name must not exceed 100 characters");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[0-9]/, "Password must include at least one number")
  .regex(/[^a-zA-Z0-9]/, "Password must include at least one special character");

export const tokenStringSchema = z
  .string()
  .trim()
  .min(16, "Invalid token format")
  .max(512, "Invalid token format");

export const registerSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(["student", "teacher"]).optional().default("student"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, "Password is required").max(128, "Invalid password"),
    totpCode: z.string().trim().min(6).max(16).optional(),
  })
  .strict();

export const mfaVerifyCodeSchema = z
  .object({
    code: z.string().trim().min(6, "Enter a 6-digit authenticator or backup code").max(16),
  })
  .strict();

export const mfaDisableSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    code: z.string().trim().min(6, "Enter a 6-digit authenticator or backup code").max(16),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: tokenStringSchema,
    newPassword: passwordSchema,
  })
  .strict();

export const verifyEmailSchema = z
  .object({
    token: tokenStringSchema,
  })
  .strict();

export const resendVerificationSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

function isValidIanaTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const phoneSchema = z
  .string()
  .trim()
  .max(32, "Phone number must not exceed 32 characters")
  .refine((value) => value === "" || /^\+?[0-9\s\-().]{6,24}$/.test(value), {
    message: "Please enter a valid phone number",
  });

export const notificationPreferencesSchema = z
  .object({
    emailAnnouncements: z.boolean().optional(),
    courseUpdates: z.boolean().optional(),
    securityAlerts: z.boolean().optional(),
  })
  .strict();

export const privacyPreferencesSchema = z
  .object({
    showProfileInCourses: z.boolean().optional(),
    showAchievementsPublicly: z.boolean().optional(),
    allowDirectMessages: z.boolean().optional(),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    headline: z.string().trim().max(140, "Headline must not exceed 140 characters").optional(),
    bio: z.string().trim().max(1000, "Bio must not exceed 1000 characters").optional(),
    phone: phoneSchema.optional(),
    timezone: z
      .string()
      .trim()
      .min(1, "Timezone is required")
      .max(64, "Timezone is too long")
      .refine(isValidIanaTimeZone, { message: "Please select a valid IANA timezone" })
      .optional(),
    preferredLanguage: z
      .enum(["en", "hi", "es"], {
        errorMap: () => ({
          message: "Supported UI languages are English (en), Hindi (hi), and Spanish (es)",
        }),
      })
      .optional(),
    themePreference: z.enum(["system", "light", "dark"]).optional(),
    notificationPreferences: notificationPreferencesSchema.optional(),
    privacyPreferences: privacyPreferencesSchema.optional(),
    avatarUrl: z
      .union([
        z
          .string()
          .trim()
          .refine(
            (value) =>
              /^\/api\/v1\/users\/avatars\/[a-zA-Z0-9._-]+$/.test(value) ||
              (/^https?:\/\//i.test(value) && z.string().url().safeParse(value).success),
            {
              message: "Avatar URL must be a valid http/https URL or uploaded avatar asset",
            },
          ),
        z.literal(""),
        z.null(),
      ])
      .optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: passwordSchema,
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type MfaVerifyCodeInput = z.infer<typeof mfaVerifyCodeSchema>;
export type MfaDisableInput = z.infer<typeof mfaDisableSchema>;
