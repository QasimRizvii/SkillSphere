import type { CourseDetailDto } from "@skillsphere/shared-types";
import { Award, BookOpen, CheckCircle2, Clock, Edit3 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatCoursePrice } from "@/utils/courseFormat";

interface OwnerCoursePreviewModalProps {
  course: CourseDetailDto | null;
  busy: boolean;
  onClose: () => void;
  onPublish: (course: CourseDetailDto) => void;
}

export function OwnerCoursePreviewModal({
  course,
  busy,
  onClose,
  onPublish,
}: OwnerCoursePreviewModalProps) {
  return (
    <Modal
      open={Boolean(course)}
      onClose={onClose}
      title={course ? `Course Preview — ${course.title}` : "Course Preview"}
    >
      {course ? (
        <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-xs">
          <div className="rounded-xl border border-border-subtle bg-surface-bg p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={course.status === "published" ? "teal" : "neutral"}>
                {course.status}
              </Badge>
              <Badge tone="blue">{formatCoursePrice(course)}</Badge>
              <Badge tone="violet">{course.level}</Badge>
            </div>
            <h3 className="text-base font-bold text-text-main">{course.title}</h3>
            <p className="text-text-secondary">{course.subtitle}</p>
            <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-text-secondary">
              <span className="inline-flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {course.totalLessons} lessons ({course.sections.length} modules)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {course.totalDurationMinutes} min total
              </span>
              {course.certificateSettings ? (
                <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Certificate Rules (min quiz {course.certificateSettings.minimumQuizPassingPercent}
                  %)
                </span>
              ) : (
                <span>Standard Completion</span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-text-main">Curriculum Structure</h4>
            {course.sections.length === 0 ? (
              <p className="text-text-secondary">No modules added yet.</p>
            ) : (
              course.sections.map((section, idx) => (
                <div
                  key={section.sectionId}
                  className="rounded-xl border border-border-subtle bg-surface-card p-3 space-y-1.5"
                >
                  <p className="font-semibold text-text-main">
                    Module {idx + 1}: {section.title} ({section.lessons.length} lessons)
                  </p>
                  {section.lessons.length === 0 ? (
                    <p className="text-[11px] text-text-secondary">No lessons in this module.</p>
                  ) : (
                    <ul className="space-y-1">
                      {section.lessons.map((lesson, lIdx) => (
                        <li
                          key={lesson.lessonId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-bg px-2.5 py-1.5"
                        >
                          <span className="text-text-main">
                            {lIdx + 1}. {lesson.title}
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <Badge tone="neutral">{lesson.type}</Badge>
                            {lesson.isMandatory !== false ? (
                              <Badge tone="blue">Mandatory</Badge>
                            ) : (
                              <Badge tone="neutral">Optional</Badge>
                            )}
                            {lesson.isFreePreview ? <Badge tone="teal">Free Preview</Badge> : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-3">
            <LinkButton to={`/owner/courses/${course.id}/edit`} variant="outline" size="sm">
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Curriculum
            </LinkButton>
            {course.status !== "published" ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => onPublish(course)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Publish Live
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
