import type { AiPlanTier } from "./ai.js";

export type AccountCapability = "learner" | "teacher";
export type AdminRole = "none" | "admin" | "owner" | "super_admin";
export type SupportedUiLanguage = "en" | "hi" | "es";
export type ThemePreference = "system" | "light" | "dark";

export interface UserNotificationPreferences {
  emailAnnouncements: boolean;
  courseUpdates: boolean;
  securityAlerts: boolean;
}

export function isOwnerAdminRole(role: AdminRole | undefined | null): boolean {
  return role === "owner" || role === "super_admin";
}

export function isPrivilegedAdminRole(role: AdminRole | undefined | null): boolean {
  return role === "admin" || role === "owner" || role === "super_admin";
}
export type TeacherCapabilityStatus =
  "none" | "pending" | "changes_requested" | "approved" | "rejected";
export type AccountStatus = "active" | "suspended" | "disabled";

export interface UserCapabilities {
  learner: boolean;
  teacher: boolean;
}

/**
 * Safe user representation exposed to clients (never contains password hashes or token secrets).
 */
export interface PublicUserDto {
  id: string;
  fullName: string;
  email: string;
  capabilities: UserCapabilities;
  teacherStatus: TeacherCapabilityStatus;
  adminRole: AdminRole;
  subscriptionTier?: AiPlanTier;
  isEmailVerified: boolean;
  status: AccountStatus;
  headline: string;
  bio: string;
  phone?: string;
  timezone: string;
  preferredLanguage: string;
  avatarUrl: string | null;
  themePreference?: ThemePreference;
  notificationPreferences?: UserNotificationPreferences;
  mfaEnabled?: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Active session summary safe for user session management UI.
 */
export interface AuthSessionDto {
  id: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

/**
 * Authentication response payload containing short-lived access token and sanitized user profile.
 */
export interface AuthSessionPayload {
  accessToken: string;
  expiresInSeconds: number;
  user: PublicUserDto;
  mfaRequired?: false;
}

export interface MfaSetupPayload {
  secret: string;
  otpauthUri: string;
  backupCodes?: string[];
}

export interface MfaLoginChallengePayload {
  mfaRequired: true;
  email: string;
  message: string;
}

/**
 * Email verification / password reset request acknowledgment.
 */
export interface VerificationStatusPayload {
  verified: boolean;
}
