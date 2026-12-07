import type { AiPlanTier } from "./ai.js";

export type AccountCapability = "learner" | "teacher";
export type AdminRole = "none" | "admin" | "super_admin";
export type SupportedUiLanguage = "en" | "hi" | "es";
export type ThemePreference = "system" | "light" | "dark";

export type AdminPermission =
  | "analytics:read"
  | "website:manage"
  | "courses:manage"
  | "students:manage"
  | "teachers:manage"
  | "features:manage"
  | "ai:manage"
  | "finance:manage"
  | "marketing:manage"
  | "settings:manage"
  | "security:manage"
  | "system:manage";

export const ALL_ADMIN_PERMISSIONS: readonly AdminPermission[] = [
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

export interface UserNotificationPreferences {
  emailAnnouncements: boolean;
  courseUpdates: boolean;
  securityAlerts: boolean;
}

export interface UserPrivacyPreferences {
  showProfileInCourses: boolean;
  showAchievementsPublicly: boolean;
  allowDirectMessages: boolean;
}

/**
 * Normalizes legacy role values (for example migrating historical "owner" rows to "super_admin").
 */
export function normalizeAdminRole(role: string | undefined | null): AdminRole {
  if (role === "super_admin" || role === "owner") {
    return "super_admin";
  }
  if (role === "admin") {
    return "admin";
  }
  return "none";
}

export function isSuperAdminRole(role: AdminRole | string | undefined | null): boolean {
  return normalizeAdminRole(role) === "super_admin";
}

export function isPrivilegedAdminRole(role: AdminRole | string | undefined | null): boolean {
  const normalized = normalizeAdminRole(role);
  return normalized === "admin" || normalized === "super_admin";
}

export function resolveAdminPermissions(
  role: AdminRole | string | undefined | null,
  explicitPermissions?: readonly string[] | null,
): AdminPermission[] {
  const normalized = normalizeAdminRole(role);
  if (normalized === "super_admin") {
    return [...ALL_ADMIN_PERMISSIONS];
  }
  if (normalized !== "admin" || !Array.isArray(explicitPermissions)) {
    return [];
  }
  const validSet = new Set<string>(ALL_ADMIN_PERMISSIONS);
  const resolved: AdminPermission[] = [];
  for (const item of explicitPermissions) {
    if (validSet.has(item) && !resolved.includes(item as AdminPermission)) {
      resolved.push(item as AdminPermission);
    }
  }
  return resolved;
}

export function hasAdminPermission(
  user:
    | {
        adminRole?: AdminRole | string | null;
        adminPermissions?: readonly string[] | null;
      }
    | undefined
    | null,
  permission: AdminPermission,
): boolean {
  if (!user) {
    return false;
  }
  const normalized = normalizeAdminRole(user.adminRole);
  if (normalized === "super_admin") {
    return true;
  }
  if (normalized !== "admin") {
    return false;
  }
  return Array.isArray(user.adminPermissions) && user.adminPermissions.includes(permission);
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
  adminPermissions?: AdminPermission[];
  subscriptionTier?: AiPlanTier;
  customDailyAiLimit?: number | null;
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
  privacyPreferences?: UserPrivacyPreferences;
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
