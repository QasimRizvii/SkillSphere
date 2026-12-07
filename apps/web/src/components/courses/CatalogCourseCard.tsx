import type { CourseLevel, CourseSummaryDto } from "@skillsphere/shared-types";
import { Award, BookOpen, Clock, Globe, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { CourseThumbnail } from "@/components/courses/CourseThumbnail";
import { Badge } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { formatCoursePrice, formatDuration, resolveThumbnailSrc } from "@/utils/courseFormat";

const LEVEL_LABELS: Record<CourseLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  all_levels: "All Levels",
};

const LEVEL_THEMES: Record<CourseLevel, "violet" | "blue" | "teal" | "indigo"> = {
  beginner: "teal",
  intermediate: "blue",
  advanced: "violet",
  all_levels: "indigo",
};

interface CatalogCourseCardProps {
  course: CourseSummaryDto;
}

export function CatalogCourseCard({ course }: CatalogCourseCardProps) {
  const imageSrc = resolveThumbnailSrc(course.thumbnailUrl);

  return (
    <Card interactive className="flex h-full flex-col overflow-hidden">
      <Link to={`/courses/${course.slug}`} className="block focus:outline-none">
        {imageSrc ? (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-2xl border-b border-border-subtle bg-surface-muted">
            <img
              src={imageSrc}
              alt={`${course.title} cover`}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <CourseThumbnail
            title={course.title}
            categoryName={course.categoryName ?? "SkillSphere"}
            theme={LEVEL_THEMES[course.level]}
          />
        )}
      </Link>

      <CardContent className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {course.categoryName ? <Badge tone="blue">{course.categoryName}</Badge> : null}
          <Badge tone="neutral">{LEVEL_LABELS[course.level]}</Badge>
          <Badge tone={course.pricing.isFree ? "teal" : "amber"}>{formatCoursePrice(course)}</Badge>
        </div>

        <Link to={`/courses/${course.slug}`} className="mt-4 block hover:text-brand-primary">
          <h2 className="text-lg font-bold leading-snug text-text-main">{course.title}</h2>
        </Link>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-text-secondary">
          {course.subtitle}
        </p>

        {course.tags.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {course.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-secondary"
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border-subtle pt-4 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            <strong className="font-semibold text-text-main">
              {course.ratingCount > 0 ? course.ratingAverage.toFixed(1) : "New"}
            </strong>
            {course.ratingCount > 0 ? <span>({course.ratingCount})</span> : null}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-brand-secondary" aria-hidden="true" />
            {formatDuration(course.totalDurationMinutes)}
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            {course.totalLessons} lessons
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate text-xs font-semibold text-text-main">
              {course.instructor?.isVerifiedEducator ? (
                <Award className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
              ) : null}
              <span className="truncate">{course.instructor?.displayName ?? "Educator"}</span>
            </p>
            <p className="inline-flex items-center gap-1 truncate text-[11px] text-text-secondary">
              <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
              {course.language}
            </p>
          </div>
          <LinkButton to={`/courses/${course.slug}`} variant="outline" size="sm">
            View Details
          </LinkButton>
        </div>
      </CardContent>
    </Card>
  );
}
