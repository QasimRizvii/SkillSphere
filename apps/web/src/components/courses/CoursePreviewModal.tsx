import { BookCheck, Clock, Globe, Layers, Star } from "lucide-react";
import { DemoNoticeBanner } from "@/components/common/DemoNoticeBanner";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { DemoCourse } from "@/types/app";

interface CoursePreviewModalProps {
  course: DemoCourse | null;
  onClose: () => void;
}

export function CoursePreviewModal({ course, onClose }: CoursePreviewModalProps) {
  if (!course) {
    return null;
  }

  return (
    <Modal
      open={Boolean(course)}
      onClose={onClose}
      title={course.title}
      description={`${course.categoryName} · Taught by ${course.instructorName} (${course.instructorRole})`}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="violet">Demo Course Preview</Badge>
          <Badge tone="blue">{course.format}</Badge>
          <Badge tone="neutral">{course.level}</Badge>
          <Badge tone={course.priceUsd === 0 ? "teal" : "amber"}>
            {course.priceUsd === 0 ? "Free Access" : `$${course.priceUsd} USD`}
          </Badge>
        </div>

        <p className="text-sm leading-relaxed text-text-secondary">{course.subtitle}</p>

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4 text-xs sm:grid-cols-4">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <span>
              <strong>{course.rating}</strong> ({course.reviewsCount} reviews)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-secondary" aria-hidden="true" />
            <span>{course.durationHours} hours</span>
          </div>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <span>{course.lessonsCount} lessons</span>
          </div>
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-brand-accent" aria-hidden="true" />
            <span>{course.language}</span>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-text-main">Sample Syllabus Outline</h3>
          <ul className="mt-2.5 space-y-2">
            {course.syllabusPreview.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-lg border border-border-subtle bg-surface-card px-3.5 py-2.5 text-sm text-text-secondary"
              >
                <BookCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <DemoNoticeBanner message="Sample Preview Outline: Open Course Discovery (/courses) to browse live published courses, enroll, watch lessons, and earn verified certificates." />

        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose}>
            Close Preview
          </Button>
          <LinkButton to="/pricing" variant="primary" onClick={onClose}>
            Compare Freemium Plans
          </LinkButton>
        </div>
      </div>
    </Modal>
  );
}
