import type { CourseSummaryDto } from "@skillsphere/shared-types";
import { webEnv } from "@/constants/env";

export function formatCoursePrice(course: Pick<CourseSummaryDto, "pricing">): string {
  if (course.pricing.isFree || course.pricing.amount === 0) {
    return "Free";
  }
  return course.pricing.currency === "USD"
    ? `$${course.pricing.amount}`
    : `₹${course.pricing.amount}`;
}

export function resolveThumbnailSrc(thumbnailUrl: string | null): string | null {
  if (!thumbnailUrl) return null;
  if (thumbnailUrl.startsWith("http")) return thumbnailUrl;
  const apiOrigin = webEnv.VITE_API_URL.replace(/\/api\/v1\/?$/, "");
  return `${apiOrigin}${thumbnailUrl}`;
}

export function formatDuration(totalMinutes: number): string {
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
