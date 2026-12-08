import {
  isPrivilegedAdminRole,
  type CourseLevel,
  type CourseSummaryDto,
  type PublicUserDto,
} from "@skillsphere/shared-types";
import { webEnv } from "@/constants/env";

export function formatCoursePrice(course: Pick<CourseSummaryDto, "pricing">): string {
  if (course.pricing.isFree || course.pricing.amount === 0) {
    return "Free";
  }
  const symbol = course.pricing.currency === "USD" ? "$" : "₹";
  const discount = course.pricing.discountPercent ?? 0;
  const effective = course.pricing.effectiveAmount ?? course.pricing.amount;
  if (discount > 0 && effective < course.pricing.amount) {
    return `${symbol}${effective} (${discount}% off)`;
  }
  return `${symbol}${course.pricing.amount}`;
}

/**
 * Resolves uploaded API asset paths (e.g. /api/v1/users/avatars/..., /api/v1/courses/thumbnails/...)
 * to the configured backend API origin while passing through http(s), data:, and blob: URLs.
 */
export function resolveMediaSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  const apiOrigin = webEnv.VITE_API_URL.replace(/\/api\/v1\/?$/, "");
  return `${apiOrigin}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

export function resolveThumbnailSrc(thumbnailUrl: string | null): string | null {
  return resolveMediaSrc(thumbnailUrl);
}

/**
 * Single source of truth for the default home route of an authenticated user by role.
 */
export function resolveRoleHomePath(user: PublicUserDto | null | undefined): string {
  if (!user) return "/";
  if (isPrivilegedAdminRole(user.adminRole)) return "/admin";
  if (user.capabilities.teacher) return "/teacher/dashboard";
  return "/dashboard";
}

export const COURSE_LEVEL_OPTIONS: ReadonlyArray<{
  value: CourseLevel;
  label: string;
  description: string;
}> = [
  {
    value: "beginner",
    label: "Beginner",
    description: "No prior experience required.",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    description: "Basic knowledge of the subject recommended.",
  },
  {
    value: "advanced",
    label: "Advanced",
    description: "Strong foundational knowledge and practical experience recommended.",
  },
  {
    value: "all_levels",
    label: "All Levels",
    description:
      "Only choose this if your course genuinely spans beginner through advanced levels.",
  },
] as const;

export const COURSE_LEVEL_LABELS: Record<CourseLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  all_levels: "All Levels",
};

export function formatCourseLevel(level: CourseLevel | string | undefined | null): string {
  if (!level) return "Beginner";
  if (level in COURSE_LEVEL_LABELS) {
    return COURSE_LEVEL_LABELS[level as CourseLevel];
  }
  return level.replace("_", " ");
}

export const CATEGORY_ICON_OPTIONS = [
  "BookOpen",
  "Code2",
  "Globe",
  "BrainCircuit",
  "BarChart3",
  "ShieldCheck",
  "Cloud",
  "Database",
  "Palette",
  "Briefcase",
  "Megaphone",
  "Sparkles",
  "TrendingUp",
  "Smartphone",
  "Gamepad2",
  "Calculator",
] as const;

export function formatDuration(totalMinutes: number): string {
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
