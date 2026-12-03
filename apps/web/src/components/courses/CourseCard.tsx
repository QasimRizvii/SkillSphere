import { BookOpen, Clock, Star, Users } from "lucide-react";
import { CourseThumbnail } from "@/components/courses/CourseThumbnail";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import type { DemoCourse } from "@/types/app";

interface CourseCardProps {
  course: DemoCourse;
  onPreview: (course: DemoCourse) => void;
}

export function CourseCard({ course, onPreview }: CourseCardProps) {
  const isFree = course.priceUsd === 0;

  return (
    <Card interactive className="flex h-full flex-col overflow-hidden">
      <CourseThumbnail
        title={course.title}
        categoryName={course.categoryName}
        theme={course.thumbnailTheme}
      />

      <CardContent className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={course.format === "Live Cohort" ? "violet" : "blue"}>{course.format}</Badge>
          <Badge tone="neutral">{course.level}</Badge>
          <Badge tone={isFree ? "teal" : "amber"}>{isFree ? "Free" : `$${course.priceUsd}`}</Badge>
        </div>

        <h3 className="mt-4 text-lg font-bold leading-snug text-text-main">{course.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-text-secondary">
          {course.subtitle}
        </p>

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

        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border-subtle pt-4 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
            <strong className="font-semibold text-text-main">{course.rating.toFixed(1)}</strong>
            <span>({course.reviewsCount})</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-brand-secondary" aria-hidden="true" />
            {course.durationHours}h
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            {course.lessonsCount} lessons
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-text-main">{course.instructorName}</p>
            <p className="inline-flex items-center gap-1 truncate text-[11px] text-text-secondary">
              <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
              {course.instructorRole}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => onPreview(course)}>
            Preview
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
