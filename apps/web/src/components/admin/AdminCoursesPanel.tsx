import { useState } from "react";
import type {
  CategoryDto,
  CommunityReportDto,
  CourseDetailDto,
  CourseModerationAction,
  CourseReportDto,
  CourseStatus,
  CourseSummaryDto,
} from "@skillsphere/shared-types";
import {
  Archive,
  CheckCircle2,
  Edit3,
  Eye,
  Flag,
  FolderTree,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { formatCoursePrice } from "@/utils/courseFormat";

interface AdminCoursesPanelProps {
  courses: CourseSummaryDto[];
  categories: CategoryDto[];
  courseReports: CourseReportDto[];
  communityReports: CommunityReportDto[];
  search: string;
  statusFilter: string;
  busy: boolean;
  onSearchChange: (v: string) => void;
  onStatusFilterChange: (v: string) => void;
  onFilterSubmit: () => void;
  onPreviewCourse: (courseId: string) => void;
  onCourseAction: (
    course: CourseSummaryDto,
    action: "publish" | "unpublish" | "archive" | "restore" | "delete",
  ) => void;
  onModerateCourse: (courseId: string, action: CourseModerationAction, notes?: string) => void;
  onCreateCategory: (name: string, description: string) => Promise<void>;
  onToggleCategory: (category: CategoryDto) => Promise<void>;
  onResolveCourseReport: (
    reportId: string,
    status: "resolved" | "dismissed",
    notes: string,
  ) => void;
  onResolveCommunityReport: (
    reportId: string,
    status: "resolved" | "dismissed",
    notes: string,
  ) => void;
  previewCourseDetail?: CourseDetailDto | null;
}

export function AdminCoursesPanel({
  courses,
  categories,
  courseReports,
  communityReports,
  search,
  statusFilter,
  busy,
  onSearchChange,
  onStatusFilterChange,
  onFilterSubmit,
  onPreviewCourse,
  onCourseAction,
  onModerateCourse,
  onCreateCategory,
  onToggleCategory,
  onResolveCourseReport,
  onResolveCommunityReport,
}: AdminCoursesPanelProps) {
  const [subTab, setSubTab] = useState<"catalog" | "categories" | "reports">("catalog");
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [moderationNotes, setModerationNotes] = useState("");
  const [reportNotes, setReportNotes] = useState("");

  const openCourseReports = courseReports.filter((r) => r.status === "open").length;
  const openCommunityReports = communityReports.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={subTab === "catalog" ? "primary" : "outline"}
            onClick={() => setSubTab("catalog")}
          >
            Courses ({courses.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={subTab === "categories" ? "primary" : "outline"}
            onClick={() => setSubTab("categories")}
          >
            <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
            Categories ({categories.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={subTab === "reports" ? "primary" : "outline"}
            onClick={() => setSubTab("reports")}
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Reports ({openCourseReports + openCommunityReports} open)
          </Button>
        </div>

        <LinkButton to="/admin/courses/new" variant="primary" size="sm">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Course
        </LinkButton>
      </div>

      {subTab === "catalog" ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <Input
                  label="Search Courses"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Title, slug, tag..."
                />
              </div>
              <div className="w-44">
                <Select
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => onStatusFilterChange(e.target.value as "all" | CourseStatus)}
                >
                  <option value="all">All Statuses</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                  <option value="archived">Archived</option>
                </Select>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={onFilterSubmit}>
                Apply Filter
              </Button>
            </div>

            {statusFilter === "pending_review" ||
            courses.some((c) => c.status === "pending_review") ? (
              <Input
                label="Moderation Note (used when rejecting or suspending)"
                value={moderationNotes}
                onChange={(e) => setModerationNotes(e.target.value)}
                placeholder="Optional editorial feedback for instructor..."
              />
            ) : null}

            <div className="space-y-2.5">
              {courses.length === 0 ? (
                <p className="py-6 text-center text-xs text-text-secondary">
                  No courses match the active filters.
                </p>
              ) : (
                courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-text-main">{course.title}</strong>
                        <Badge tone={course.status === "published" ? "teal" : "neutral"}>
                          {course.status.replace("_", " ")}
                        </Badge>
                        <Badge tone="blue">{formatCoursePrice(course)}</Badge>
                      </div>
                      <p className="text-[11px] text-text-secondary">
                        {course.totalLessons} lessons • {course.enrollmentCount} enrolled • By{" "}
                        {course.instructor?.displayName ?? "Instructor"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => onPreviewCourse(course.id)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <LinkButton
                        to={`/admin/courses/${course.id}/edit`}
                        variant="outline"
                        size="sm"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </LinkButton>

                      {course.status === "pending_review" ? (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => onModerateCourse(course.id, "publish", moderationNotes)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => onModerateCourse(course.id, "reject", moderationNotes)}
                          >
                            <XCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                            Reject
                          </Button>
                        </>
                      ) : course.status === "published" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "unpublish")}
                        >
                          Unpublish
                        </Button>
                      ) : course.status === "archived" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "restore")}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Restore
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "publish")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Publish
                        </Button>
                      )}

                      {course.status !== "archived" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "archive")}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          Archive
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy || course.enrollmentCount > 0}
                        title={
                          course.enrollmentCount > 0
                            ? "Courses with enrolled learners cannot be deleted; archive instead."
                            : "Delete course permanently"
                        }
                        onClick={() => onCourseAction(course, "delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {subTab === "categories" ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            <h3 className="text-sm font-bold text-text-main">Course Categories</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="New Category Name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Cloud Engineering"
              />
              <Textarea
                label="Description"
                rows={1}
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder="Short catalog summary..."
              />
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || catName.trim().length < 2}
              onClick={async () => {
                await onCreateCategory(catName.trim(), catDescription.trim());
                setCatName("");
                setCatDescription("");
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Category
            </Button>

            <div className="grid gap-2 sm:grid-cols-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-text-main">{cat.name}</p>
                    <p className="text-[11px] text-text-secondary">
                      /{cat.slug} • {cat.isActive ? "Active" : "Hidden"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => void onToggleCategory(cat)}
                  >
                    {cat.isActive ? "Hide" : "Activate"}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {subTab === "reports" ? (
        <Card>
          <CardContent className="space-y-4 p-4 text-xs">
            <Input
              label="Resolution Note"
              value={reportNotes}
              onChange={(e) => setReportNotes(e.target.value)}
              placeholder="Moderator resolution summary..."
            />

            <div>
              <h3 className="mb-2 text-sm font-bold text-text-main">
                Course Quality Reports ({courseReports.length})
              </h3>
              {courseReports.length === 0 ? (
                <p className="text-text-secondary">No course reports filed.</p>
              ) : (
                <div className="space-y-2">
                  {courseReports.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                    >
                      <div>
                        <p className="font-bold text-text-main">
                          {r.courseTitle ?? r.courseId} ·{" "}
                          <Badge tone={r.status === "open" ? "amber" : "teal"}>{r.status}</Badge>
                        </p>
                        <p className="text-text-secondary">
                          Reason: {r.reason} • {r.details}
                        </p>
                      </div>
                      {r.status === "open" ? (
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() => onResolveCourseReport(r.id, "resolved", reportNotes)}
                          >
                            Resolve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => onResolveCourseReport(r.id, "dismissed", reportNotes)}
                          >
                            Dismiss
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold text-text-main">
                Community Discussion Reports ({communityReports.length})
              </h3>
              {communityReports.length === 0 ? (
                <p className="text-text-secondary">No community reports filed.</p>
              ) : (
                <div className="space-y-2">
                  {communityReports.map((cr) => (
                    <div
                      key={cr.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                    >
                      <div>
                        <p className="font-bold text-text-main">
                          {cr.targetType} ({cr.reason}) ·{" "}
                          <Badge tone={cr.status === "open" ? "amber" : "teal"}>{cr.status}</Badge>
                        </p>
                        <p className="text-text-secondary">{cr.details}</p>
                      </div>
                      {cr.status === "open" ? (
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() => onResolveCommunityReport(cr.id, "resolved", reportNotes)}
                          >
                            Resolve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              onResolveCommunityReport(cr.id, "dismissed", reportNotes)
                            }
                          >
                            Dismiss
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
