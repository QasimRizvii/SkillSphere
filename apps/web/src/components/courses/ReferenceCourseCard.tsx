import type { CourseLevel, CourseSummaryDto } from "@skillsphere/shared-types";
import { PlayCircle, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { CourseThumbnail } from "@/components/courses/CourseThumbnail";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { formatCoursePrice, formatDuration, resolveThumbnailSrc } from "@/utils/courseFormat";

const LEVEL_THEMES: Record<CourseLevel, "violet" | "blue" | "teal" | "indigo"> = {
  beginner: "teal",
  intermediate: "blue",
  advanced: "violet",
  all_levels: "indigo",
};

interface ReferenceCourseCardProps {
  course: CourseSummaryDto;
}

export function ReferenceCourseCard({ course }: ReferenceCourseCardProps) {
  const imageSrc = resolveThumbnailSrc(course.thumbnailUrl);
  const hasDiscount = !course.pricing.isFree && (course.pricing.discountPercent ?? 0) > 0;

  let badgeLabel = "NEW";
  let badgeClass = "bg-[#7138C8] text-white";
  if (course.pricing.isFree) {
    badgeLabel = "FREE";
    badgeClass = "bg-emerald-600 text-white";
  } else if (course.enrollmentCount >= 5) {
    badgeLabel = "POPULAR";
    badgeClass = "bg-amber-500 text-white";
  }

  return (
    <Link
      to={`/courses/${course.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface-card shadow-[0_2px_12px_rgba(23,17,43,0.04)] transition-all duration-200 hover:-translate-y-1 hover:border-brand-primary/35 hover:shadow-[0_14px_30px_-10px_rgba(84,34,168,0.16)] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={course.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <CourseThumbnail
            title={course.title}
            categoryName={course.categoryName ?? "SkillSphere"}
            theme={LEVEL_THEMES[course.level]}
            className="h-full w-full rounded-none border-b-0"
          />
        )}

        <span
          className={`absolute left-2.5 top-2.5 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs ${badgeClass}`}
        >
          {badgeLabel}
        </span>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#5422A8] shadow-md">
            <PlayCircle className="h-5 w-5" />
          </span>
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-text-main transition-colors group-hover:text-brand-primary">
          {course.title}
        </h3>

        <div className="mt-2.5 flex items-center gap-2">
          <UserAvatar name={course.instructor?.displayName ?? "SkillSphere"} size="sm" />
          <span className="truncate text-xs font-medium text-text-secondary">
            {course.instructor?.displayName ?? "SkillSphere Educator"}
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-extrabold text-brand-primary dark:text-violet-300">
              {formatCoursePrice(course)}
            </span>
            {hasDiscount ? (
              <span className="text-[11px] text-text-secondary line-through">
                {course.pricing.currency === "USD" ? "$" : "₹"}
                {course.pricing.amount}
              </span>
            ) : null}
          </div>

          {course.ratingCount > 0 ? (
            <div className="inline-flex items-center gap-1 text-xs">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span className="font-bold text-text-main">{course.ratingAverage.toFixed(1)}</span>
              <span className="text-text-secondary">({course.ratingCount})</span>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-text-secondary">
              {course.totalLessons > 0
                ? `${course.totalLessons} lessons`
                : formatDuration(course.totalDurationMinutes)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
