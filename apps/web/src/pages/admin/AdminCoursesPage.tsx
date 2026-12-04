import { useCallback, useEffect, useState } from "react";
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
  CheckCircle2,
  Flag,
  FolderTree,
  Plus,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { SkillSphereSymbol } from "@/components/brand/SkillSphereLogo";
import { PageMeta } from "@/components/common/PageMeta";
import { formatCoursePrice } from "@/utils/courseFormat";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Textarea } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import {
  listAdminCommunityReports,
  resolveAdminCommunityReport,
} from "@/services/communityService";
import {
  createAdminCategory,
  getAdminCourseDetail,
  listAdminCategories,
  listAdminCourseReports,
  listAdminCourses,
  moderateAdminCourse,
  resolveAdminCourseReport,
  updateAdminCategory,
} from "@/services/courseService";

type AdminTab = "courses" | "categories" | "reports" | "community";

const COURSE_FILTER_STATUSES: Array<{ value: "all" | CourseStatus; label: string }> = [
  { value: "pending_review", label: "Pending Review" },
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "suspended", label: "Suspended" },
  { value: "draft", label: "Draft" },
];

export function AdminCoursesPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>("courses");

  const [statusFilter, setStatusFilter] = useState<"all" | CourseStatus>("pending_review");
  const [searchTerm, setSearchTerm] = useState("");
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<CourseDetailDto | null>(null);
  const [moderationNotes, setModerationNotes] = useState("");

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");

  const [reports, setReports] = useState<CourseReportDto[]>([]);
  const [communityReports, setCommunityReports] = useState<CommunityReportDto[]>([]);
  const [resolutionNotes, setResolutionNotes] = useState("");

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const loadCourses = useCallback(async () => {
    try {
      const res = await listAdminCourses({
        status: statusFilter,
        q: searchTerm.trim(),
        page: 1,
        limit: 25,
      });
      setCourses(res.items);
      if (res.items[0] && !selectedCourse) {
        const detail = await getAdminCourseDetail(res.items[0].id);
        setSelectedCourse(detail);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load admin courses.");
    }
  }, [searchTerm, selectedCourse, statusFilter]);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await listAdminCategories());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load categories.");
    }
  }, []);

  const loadReports = useCallback(async () => {
    try {
      const res = await listAdminCourseReports({ status: "all", page: 1, limit: 25 });
      setReports(res.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load course reports.");
    }
  }, []);

  const loadCommunityReports = useCallback(async () => {
    try {
      setCommunityReports(await listAdminCommunityReports());
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load community reports.");
    }
  }, []);

  useEffect(() => {
    if (activeTab === "courses") void loadCourses();
    else if (activeTab === "categories") void loadCategories();
    else if (activeTab === "community") void loadCommunityReports();
    else void loadReports();
  }, [activeTab, loadCategories, loadCommunityReports, loadCourses, loadReports]);

  const handleSelectCourse = async (courseId: string) => {
    setError(null);
    setNotice(null);
    try {
      const detail = await getAdminCourseDetail(courseId);
      setSelectedCourse(detail);
      setModerationNotes(detail.moderationNotes ?? "");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to load course syllabus.");
    }
  };

  const handleModerateCourse = async (action: CourseModerationAction) => {
    if (!selectedCourse) return;
    setError(null);
    setNotice(null);
    if ((action === "reject" || action === "suspend") && moderationNotes.trim().length < 10) {
      setError("Provide at least 10 characters of moderation notes to reject or suspend.");
      return;
    }

    setIsBusy(true);
    try {
      const updated = await moderateAdminCourse(selectedCourse.id, {
        action,
        notes: moderationNotes.trim(),
      });
      setSelectedCourse(updated);
      setNotice(`Course moderation "${action}" applied. Status is now "${updated.status}".`);
      await loadCourses();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Moderation update failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateCategory = async () => {
    setError(null);
    setNotice(null);
    if (!catName.trim() || catDescription.trim().length < 5) {
      setError("Enter category name and description (min 5 characters).");
      return;
    }
    setIsBusy(true);
    try {
      const created = await createAdminCategory({
        name: catName.trim(),
        description: catDescription.trim(),
        icon: "BookOpen",
        isActive: true,
        displayOrder: categories.length,
      });
      setCatName("");
      setCatDescription("");
      setNotice(`Category "${created.name}" created.`);
      await loadCategories();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not create category.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleCategory = async (cat: CategoryDto) => {
    setError(null);
    try {
      await updateAdminCategory(cat.id, { isActive: !cat.isActive });
      await loadCategories();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update category.");
    }
  };

  const handleResolveReport = async (reportId: string, status: "resolved" | "dismissed") => {
    setError(null);
    setNotice(null);
    const notes = resolutionNotes.trim() || "Reviewed by moderator.";
    setIsBusy(true);
    try {
      await resolveAdminCourseReport(reportId, {
        status,
        resolutionNotes: notes,
      });
      setResolutionNotes("");
      setNotice(`Report marked as ${status}.`);
      await loadReports();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update report.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleResolveCommunityReport = async (
    reportId: string,
    action: "hide_target" | "resolve" | "dismiss",
  ) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await resolveAdminCommunityReport(reportId, {
        action,
        resolutionNotes: resolutionNotes.trim() || `Action: ${action}`,
      });
      setResolutionNotes("");
      setNotice(`Community report action "${action}" applied.`);
      await loadCommunityReports();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update community report.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Admin · Course Moderation"
        description="Moderate submitted courses, manage marketplace categories, and resolve content reports."
      />
      <Container>
        <div className="mb-3 inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-3 py-1.5">
          <SkillSphereSymbol variant="light" size={22} alt="SkillSphere Admin Console" />
          <span className="text-xs font-semibold text-text-main">SkillSphere Admin Console</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Administrator Moderation"
            title="Course Catalog & Quality Control"
            description="Review course syllabi prior to publication, maintain taxonomy categories, and resolve learner reports."
          />
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/admin/teacher-applications" variant="outline" size="sm">
              Teacher Approvals
            </LinkButton>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (activeTab === "courses") void loadCourses();
                else if (activeTab === "categories") void loadCategories();
                else if (activeTab === "community") void loadCommunityReports();
                else void loadReports();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        <div
          className="mt-6 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Moderation console tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "courses"}
            onClick={() => setActiveTab("courses")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "courses"
                ? "bg-brand-primary text-white"
                : "border border-border-subtle bg-surface-card text-text-secondary"
            }`}
          >
            Course Submissions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "categories"}
            onClick={() => setActiveTab("categories")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "categories"
                ? "bg-brand-primary text-white"
                : "border border-border-subtle bg-surface-card text-text-secondary"
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            Categories
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "reports"}
            onClick={() => setActiveTab("reports")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "reports"
                ? "bg-brand-primary text-white"
                : "border border-border-subtle bg-surface-card text-text-secondary"
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            Reported Content
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "community"}
            onClick={() => setActiveTab("community")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "community"
                ? "bg-brand-primary text-white"
                : "border border-border-subtle bg-surface-card text-text-secondary"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Community Reports
          </button>
        </div>

        {notice ? (
          <div
            role="status"
            className="mt-5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
          >
            {notice}
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        {activeTab === "courses" ? (
          <div className="mt-6 space-y-5">
            <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {COURSE_FILTER_STATUSES.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setStatusFilter(item.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      statusFilter === item.value
                        ? "bg-brand-primary text-white"
                        : "bg-surface-bg text-text-secondary"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="w-full sm:w-72">
                <Input
                  label="Search courses"
                  placeholder="Title, slug, or tag..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                {courses.length === 0 ? (
                  <Card>
                    <CardContent>
                      <p className="text-sm text-text-secondary">
                        No courses match this moderation filter.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  courses.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleSelectCourse(item.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        selectedCourse?.id === item.id
                          ? "border-brand-primary bg-surface-card ring-2 ring-brand-primary/20"
                          : "border-border-subtle bg-surface-card hover:border-brand-primary/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-text-main">{item.title}</p>
                        <Badge tone="blue">{item.status.replace("_", " ")}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        {item.instructor?.displayName ?? item.teacherId} • {formatCoursePrice(item)}
                      </p>
                    </button>
                  ))
                )}
              </div>

              <div className="lg:col-span-7">
                {selectedCourse ? (
                  <Card>
                    <CardContent className="space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-4">
                        <div>
                          <h2 className="text-xl font-bold text-text-main">
                            {selectedCourse.title}
                          </h2>
                          <p className="mt-1 text-xs text-text-secondary">
                            {selectedCourse.subtitle}
                          </p>
                        </div>
                        <Badge tone="violet">{selectedCourse.status.replace("_", " ")}</Badge>
                      </div>

                      <p className="text-sm text-text-secondary">{selectedCourse.description}</p>

                      <div>
                        <h3 className="text-sm font-semibold text-text-main">
                          Syllabus ({selectedCourse.sections.length} sections,{" "}
                          {selectedCourse.totalLessons} lessons)
                        </h3>
                        <ul className="mt-2 space-y-2 text-xs">
                          {selectedCourse.sections.map((sec) => (
                            <li
                              key={sec.sectionId}
                              className="rounded-xl border border-border-subtle bg-surface-bg p-3"
                            >
                              <p className="font-semibold text-text-main">{sec.title}</p>
                              <ul className="mt-1 list-disc pl-5 text-text-secondary">
                                {sec.lessons.map((les) => (
                                  <li key={les.lessonId}>
                                    {les.title} ({les.type}, {les.durationMinutes}m
                                    {les.isFreePreview ? ", Free Preview" : ""})
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3 border-t border-border-subtle pt-4">
                        <Textarea
                          label="Moderation Notes"
                          rows={3}
                          placeholder="Add approval notes or required remediation details (min 10 chars to reject/suspend)..."
                          value={moderationNotes}
                          onChange={(e) => setModerationNotes(e.target.value)}
                        />
                        <div className="flex flex-wrap gap-2">
                          {selectedCourse.status === "pending_review" ||
                          selectedCourse.status === "rejected" ? (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleModerateCourse("publish")}
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Publish Course
                            </Button>
                          ) : null}
                          {selectedCourse.status === "pending_review" ||
                          selectedCourse.status === "published" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleModerateCourse("reject")}
                            >
                              <XCircle className="h-4 w-4 text-red-600" aria-hidden="true" />
                              Reject
                            </Button>
                          ) : null}
                          {selectedCourse.status === "published" ? (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleModerateCourse("suspend")}
                            >
                              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                              Suspend
                            </Button>
                          ) : null}
                          {selectedCourse.status === "suspended" ? (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleModerateCourse("restore")}
                            >
                              Restore to Published
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <p className="text-sm text-text-secondary">
                        Select a course submission to inspect curriculum and moderate.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === "categories" ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardContent className="space-y-4">
                <h2 className="text-base font-bold text-text-main">Create Category</h2>
                <Input
                  label="Category Name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g., Cloud & DevOps"
                />
                <Textarea
                  label="Description"
                  rows={3}
                  value={catDescription}
                  onChange={(e) => setCatDescription(e.target.value)}
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void handleCreateCategory()}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Category
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardContent className="space-y-3">
                <h2 className="text-base font-bold text-text-main">Existing Categories</h2>
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-text-main">
                        {cat.name} <span className="text-xs text-text-secondary">({cat.slug})</span>
                      </p>
                      <p className="text-xs text-text-secondary">{cat.description}</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleToggleCategory(cat)}
                    >
                      {cat.isActive ? "Active" : "Inactive"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {activeTab === "reports" ? (
          <div className="mt-6 space-y-4">
            <Textarea
              label="Resolution Notes"
              rows={2}
              placeholder="Enter moderation notes before resolving or dismissing a report..."
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
            />
            {reports.length === 0 ? (
              <Card>
                <CardContent>
                  <p className="text-sm text-text-secondary">No reported course issues found.</p>
                </CardContent>
              </Card>
            ) : (
              reports.map((report) => (
                <Card key={report.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-text-main">
                          {report.courseTitle ?? report.courseId}
                        </p>
                        <Badge tone={report.status === "open" ? "amber" : "teal"}>
                          {report.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        Reason: {report.reason.replace("_", " ")} • Reporter:{" "}
                        {report.reporterEmail ?? report.reporterId}
                      </p>
                      <p className="mt-2 text-sm text-text-main">{report.details}</p>
                    </div>
                    {report.status === "open" ? (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleResolveReport(report.id, "resolved")}
                        >
                          Resolve
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleResolveReport(report.id, "dismissed")}
                        >
                          Dismiss
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : null}

        {activeTab === "community" ? (
          <div className="mt-6 space-y-4">
            <Textarea
              label="Community Moderation Notes"
              rows={2}
              placeholder="Notes attached to the audit log..."
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
            />
            {communityReports.length === 0 ? (
              <Card>
                <CardContent>
                  <p className="text-sm text-text-secondary">
                    No reported reviews, discussions, or messages.
                  </p>
                </CardContent>
              </Card>
            ) : (
              communityReports.map((report) => (
                <Card key={report.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="violet">{report.targetType}</Badge>
                        <p className="text-sm font-bold text-text-main">{report.reason}</p>
                        <Badge tone={report.status === "open" ? "amber" : "teal"}>
                          {report.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        Target ID: {report.targetId} • Reporter: {report.reporterId}
                      </p>
                      {report.details ? (
                        <p className="mt-1 text-sm text-text-main">{report.details}</p>
                      ) : null}
                    </div>
                    {report.status === "open" ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() =>
                            void handleResolveCommunityReport(report.id, "hide_target")
                          }
                        >
                          Hide Content &amp; Resolve
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleResolveCommunityReport(report.id, "dismiss")}
                        >
                          Dismiss
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : null}
      </Container>
    </div>
  );
}
