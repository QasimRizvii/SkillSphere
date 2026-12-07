import { useEffect, useState } from "react";
import type { CourseDetailDto } from "@skillsphere/shared-types";
import { Award, BookOpen, CheckCircle2, Clock, Edit3, Percent } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { formatCoursePrice } from "@/utils/courseFormat";

interface AdminCoursePreviewModalProps {
  course: CourseDetailDto | null;
  busy: boolean;
  onClose: () => void;
  onPublish: (course: CourseDetailDto) => void;
  onUpdateDiscount: (courseId: string, discountPercent: number) => void;
}

export function AdminCoursePreviewModal({
  course,
  busy,
  onClose,
  onPublish,
  onUpdateDiscount,
}: AdminCoursePreviewModalProps) {
  const [discountInput, setDiscountInput] = useState("0");

  useEffect(() => {
    setDiscountInput(String(course?.pricing.discountPercent ?? 0));
  }, [course]);

  return (
    <Modal
      open={Boolean(course)}
      onClose={onClose}
      title={course ? `Course Preview — ${course.title}` : "Course Preview"}
    >
      {course ? (
        <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-xs">
          <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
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
                <span className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-400">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Certificate Rules (min quiz {course.certificateSettings.minimumQuizPassingPercent}
                  %)
                </span>
              ) : (
                <span>Standard Completion</span>
              )}
            </div>
          </div>

          {!course.pricing.isFree ? (
            <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3">
              <div className="w-40">
                <Input
                  label="Catalog Discount (%)"
                  type="number"
                  min={0}
                  max={90}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => onUpdateDiscount(course.id, Number(discountInput) || 0)}
              >
                <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                Apply Discount
              </Button>
            </div>
          ) : null}

          <div className="space-y-2">
            <h4 className="font-bold text-text-main">Curriculum Structure</h4>
            {course.sections.length === 0 ? (
              <p className="text-text-secondary">No modules added yet.</p>
            ) : (
              course.sections.map((section, idx) => (
                <div
                  key={section.sectionId}
                  className="space-y-1.5 rounded-xl border border-border-subtle bg-surface-card p-3"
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

          <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-2">
            <LinkButton to={`/admin/courses/${course.id}/edit`} variant="outline" size="sm">
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Open in Studio
            </LinkButton>
            {course.status !== "published" && course.totalLessons > 0 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => onPublish(course)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Publish Live Now
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
