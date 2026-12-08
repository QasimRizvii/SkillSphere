import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  CertificateDto,
  EnrollmentDto,
  LiveSessionDto,
  PendingAssignmentSummaryDto,
  RecentLessonActivityDto,
  RecentQuizResultDto,
} from "@skillsphere/shared-types";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  HelpCircle,
  PlayCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { LoadingState } from "@/components/common/StateFeedback";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { listLiveSessions } from "@/services/communityService";
import {
  downloadCertificatePdf,
  getStudentLearningDashboard,
  listMyCertificates,
  listMyEnrollments,
} from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";
import { formatCourseLevel, formatDuration, resolveMediaSrc } from "@/utils/courseFormat";
import { formatDateOnly, formatDateTime } from "@/utils/dateTime";

export type LearningDashboardTab = "in_progress" | "completed" | "certificates";

function formatPlaybackSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function StudentLearningWorkspace() {
  const user = useAuthStore((state) => state.user);
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get("tab");
  const initialTab: LearningDashboardTab =
    requestedTab === "completed" || requestedTab === "certificates" ? requestedTab : "in_progress";
  const [activeTab, setActiveTab] = useState<LearningDashboardTab>(initialTab);

  const [enrollments, setEnrollments] = useState<EnrollmentDto[]>([]);
  const [recentLessons, setRecentLessons] = useState<RecentLessonActivityDto[]>([]);
  const [recentQuizResults, setRecentQuizResults] = useState<RecentQuizResultDto[]>([]);
  const [pendingAssignments, setPendingAssignments] = useState<PendingAssignmentSummaryDto[]>([]);
  const [certificates, setCertificates] = useState<CertificateDto[]>([]);
  const [upcomingLive, setUpcomingLive] = useState<LiveSessionDto[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [downloadingCert, setDownloadingCert] = useState<string | null>(null);

  const [courseSearch, setCourseSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [courseSort, setCourseSort] = useState<"recent" | "progress" | "lowest" | "title">(
    "recent",
  );

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab === "in_progress" || paramTab === "completed" || paramTab === "certificates") {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const handleSelectTab = (tab: LearningDashboardTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  const loadDashboardData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setLoadError(null);

    const [dashRes, liveRes] = await Promise.allSettled([
      getStudentLearningDashboard(),
      listLiveSessions({ filter: "all", status: "scheduled" }),
    ]);

    if (dashRes.status === "fulfilled") {
      setEnrollments(dashRes.value.enrollments);
      setRecentLessons(dashRes.value.recentLessons);
      setRecentQuizResults(dashRes.value.recentQuizResults);
      setPendingAssignments(dashRes.value.pendingAssignments);
      setCertificates(dashRes.value.certificates);
    } else {
      // Fallback cleanly to legacy endpoints so tests mocking /enrollments/me & /certificates/me stay supported
      const [enrRes, certRes] = await Promise.allSettled([
        listMyEnrollments(),
        listMyCertificates(),
      ]);
      const errors: string[] = [];
      if (enrRes.status === "fulfilled") {
        setEnrollments(enrRes.value);
      } else {
        errors.push("enrollments");
      }
      if (certRes.status === "fulfilled") {
        setCertificates(certRes.value);
      } else {
        errors.push("certificates");
      }
      if (errors.length > 0) {
        setLoadError(`Could not load your ${errors.join(" and ")}. Please retry.`);
      }
    }

    if (liveRes.status === "fulfilled") {
      const sorted = [...liveRes.value].sort(
        (a, b) => new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime(),
      );
      setUpcomingLive(sorted.slice(0, 3));
    }

    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadDashboardData();
  }, [user, loadDashboardData]);

  const handleDownloadCertificate = async (certificateNumber: string) => {
    setActionError(null);
    setDownloadingCert(certificateNumber);
    try {
      await downloadCertificatePdf(certificateNumber);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Could not download certificate PDF.",
      );
    } finally {
      setDownloadingCert(null);
    }
  };

  const inProgress = useMemo(
    () =>
      enrollments
        .filter((e) => e.status === "active")
        .sort(
          (a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
        ),
    [enrollments],
  );
  const completed = useMemo(
    () => enrollments.filter((e) => e.status === "completed"),
    [enrollments],
  );

  const avgProgress = useMemo(() => {
    if (enrollments.length === 0) return 0;
    const total = enrollments.reduce((sum, e) => sum + (e.progressPercent ?? 0), 0);
    return Math.round(total / enrollments.length);
  }, [enrollments]);

  const availableCategories = useMemo(() => {
    const names = new Set<string>();
    for (const item of enrollments) {
      if (item.categoryName) names.add(item.categoryName);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [enrollments]);

  const filterAndSort = useCallback(
    (items: EnrollmentDto[]) => {
      const q = courseSearch.trim().toLowerCase();
      const filtered = items.filter((e) => {
        if (categoryFilter !== "all" && e.categoryName !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          (e.courseTitle ?? e.courseId).toLowerCase().includes(q) ||
          (e.categoryName ?? "").toLowerCase().includes(q) ||
          (e.instructorName ?? "").toLowerCase().includes(q)
        );
      });

      if (courseSort === "progress") {
        filtered.sort((a, b) => b.progressPercent - a.progressPercent);
      } else if (courseSort === "lowest") {
        filtered.sort((a, b) => a.progressPercent - b.progressPercent);
      } else if (courseSort === "title") {
        filtered.sort((a, b) => (a.courseTitle ?? "").localeCompare(b.courseTitle ?? ""));
      } else {
        filtered.sort(
          (a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
        );
      }
      return filtered;
    },
    [courseSearch, categoryFilter, courseSort],
  );

  const visibleInProgress = useMemo(() => filterAndSort(inProgress), [filterAndSort, inProgress]);
  const visibleCompleted = useMemo(() => filterAndSort(completed), [filterAndSort, completed]);

  if (!user) return null;

  const continueEnrollment = inProgress[0] ?? null;
  const continueHref = continueEnrollment
    ? `/learn/${continueEnrollment.courseSlug ?? continueEnrollment.courseId}${
        continueEnrollment.lastLessonId
          ? `?lesson=${encodeURIComponent(continueEnrollment.lastLessonId)}`
          : ""
      }`
    : "/courses";

  return (
    <div className="space-y-6">
      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={() => void loadDashboardData()}>
            Retry
          </Button>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {actionError}
        </div>
      ) : null}

      {/* Student Learning Snapshot */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <CardContent className="p-0">
            <p className="text-xs font-medium text-text-secondary">Active Courses</p>
            <p className="mt-1 text-2xl font-extrabold text-text-main">{inProgress.length}</p>
          </CardContent>
        </Card>
        <Card className="p-4">
          <CardContent className="p-0">
            <p className="text-xs font-medium text-text-secondary">Completed</p>
            <p className="mt-1 text-2xl font-extrabold text-text-main">{completed.length}</p>
          </CardContent>
        </Card>
        <Card className="p-4">
          <CardContent className="p-0">
            <p className="flex items-center gap-1 text-xs font-medium text-text-secondary">
              <TrendingUp className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
              Avg Completion
            </p>
            <p className="mt-1 text-2xl font-extrabold text-brand-primary">{avgProgress}%</p>
          </CardContent>
        </Card>
        <Card className="p-4">
          <CardContent className="p-0">
            <p className="flex items-center gap-1 text-xs font-medium text-text-secondary">
              <Award className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              Certificates
            </p>
            <p className="mt-1 text-2xl font-extrabold text-text-main">{certificates.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Continue Learning Hero Shortcut */}
      {continueEnrollment ? (
        <Card className="border-brand-primary/30 bg-surface-card">
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {resolveMediaSrc(continueEnrollment.thumbnailUrl ?? null) ? (
                <img
                  src={resolveMediaSrc(continueEnrollment.thumbnailUrl ?? null)!}
                  alt={continueEnrollment.courseTitle ?? "Course thumbnail"}
                  className="hidden h-16 w-24 shrink-0 rounded-xl object-cover ring-1 ring-border-subtle sm:block"
                />
              ) : null}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="violet">Continue Learning</Badge>
                  {continueEnrollment.categoryName ? (
                    <Badge tone="neutral">{continueEnrollment.categoryName}</Badge>
                  ) : null}
                </div>
                <h2 className="text-lg font-bold text-text-main">
                  {continueEnrollment.courseTitle ?? "Enrolled Course"}
                </h2>
                <p className="text-xs text-text-secondary">
                  {continueEnrollment.completedLessonsCount} of{" "}
                  {continueEnrollment.totalLessonsSnapshot} lessons completed (
                  {continueEnrollment.progressPercent}%)
                  {continueEnrollment.lastLessonTitle
                    ? ` • Last lesson: ${continueEnrollment.lastLessonTitle}`
                    : ""}
                  {(continueEnrollment.lastPositionSeconds ?? 0) > 0
                    ? ` (${formatPlaybackSeconds(continueEnrollment.lastPositionSeconds!)})`
                    : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton to={continueHref} variant="primary" size="sm">
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Resume Course
              </LinkButton>
              <LinkButton to="/ai-hub" variant="outline" size="sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Ask AI Tutor
              </LinkButton>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* My Learning Courses & Certificates Tabs */}
      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Learning tabs">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "in_progress"}
                onClick={() => handleSelectTab("in_progress")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "in_progress"
                    ? "bg-brand-primary text-white"
                    : "bg-surface-bg text-text-secondary hover:text-text-main"
                }`}
              >
                In Progress ({inProgress.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "completed"}
                onClick={() => handleSelectTab("completed")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "completed"
                    ? "bg-brand-primary text-white"
                    : "bg-surface-bg text-text-secondary hover:text-text-main"
                }`}
              >
                Completed ({completed.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "certificates"}
                onClick={() => handleSelectTab("certificates")}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "certificates"
                    ? "bg-brand-primary text-white"
                    : "bg-surface-bg text-text-secondary hover:text-text-main"
                }`}
              >
                Certificates ({certificates.length})
              </button>
            </div>
            <span className="text-xs text-text-secondary">
              Total enrolled: <strong className="text-text-main">{enrollments.length}</strong>
            </span>
          </div>

          {activeTab !== "certificates" && enrollments.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-12">
              <div className={availableCategories.length > 0 ? "sm:col-span-5" : "sm:col-span-8"}>
                <Input
                  label="Filter courses"
                  type="search"
                  placeholder="Search title, category, or instructor..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                />
              </div>
              {availableCategories.length > 0 ? (
                <div className="sm:col-span-3">
                  <Select
                    label="Category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All Categories</option>
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
              <div className="sm:col-span-4">
                <Select
                  label="Sort by"
                  value={courseSort}
                  onChange={(e) =>
                    setCourseSort(e.target.value as "recent" | "progress" | "lowest" | "title")
                  }
                >
                  <option value="recent">Recently Accessed</option>
                  <option value="progress">Highest Progress</option>
                  <option value="lowest">Lowest Progress</option>
                  <option value="title">Title (A–Z)</option>
                </Select>
              </div>
            </div>
          ) : null}

          {isLoading ? (
            <LoadingState title="Loading your courses and certificates..." />
          ) : activeTab === "in_progress" ? (
            visibleInProgress.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm font-medium text-text-main">
                  {courseSearch || categoryFilter !== "all"
                    ? "No enrolled courses match your search"
                    : "No courses currently in progress"}
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  {courseSearch || categoryFilter !== "all"
                    ? "Clear your filters or browse the catalog for more courses."
                    : "Enroll in a published course to start tracking lessons, quizzes, and progress."}
                </p>
                <div className="mt-4">
                  {courseSearch || categoryFilter !== "all" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setCourseSearch("");
                        setCategoryFilter("all");
                      }}
                    >
                      Clear Filter
                    </Button>
                  ) : (
                    <LinkButton to="/courses" variant="outline" size="sm">
                      Explore Courses
                    </LinkButton>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visibleInProgress.map((item) => {
                  const thumb = resolveMediaSrc(item.thumbnailUrl ?? null);
                  const resumeTo = `/learn/${item.courseSlug ?? item.courseId}${
                    item.lastLessonId ? `?lesson=${encodeURIComponent(item.lastLessonId)}` : ""
                  }`;
                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-xl border border-border-subtle bg-surface-bg p-4"
                    >
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.courseTitle ?? "Course thumbnail"}
                            className="h-32 w-full shrink-0 rounded-lg object-cover ring-1 ring-border-subtle sm:h-16 sm:w-24"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary sm:h-16 sm:w-24">
                            <BookOpen className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="min-w-0 break-words text-sm font-bold text-text-main sm:truncate">
                              {item.courseTitle ?? item.courseId}
                            </h3>
                            <Badge tone="blue" className="shrink-0">
                              {item.progressPercent}%
                            </Badge>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-text-secondary">
                            {item.categoryName ? <span>{item.categoryName}</span> : null}
                            {item.courseLevel ? (
                              <span>• {formatCourseLevel(item.courseLevel)}</span>
                            ) : null}
                            {item.instructorName ? <span>• {item.instructorName}</span> : null}
                          </div>
                          <p className="mt-1 text-xs text-text-secondary">
                            {item.completedRequiredLessonsCount ?? item.completedLessonsCount} /{" "}
                            {item.requiredLessonsCount ?? item.totalLessonsSnapshot} required
                            lessons
                            {" • "}
                            {item.remainingRequiredLessonsCount ??
                              Math.max(
                                0,
                                (item.requiredLessonsCount ?? item.totalLessonsSnapshot) -
                                  (item.completedRequiredLessonsCount ??
                                    item.completedLessonsCount),
                              )}{" "}
                            remaining
                            {item.totalModulesCount !== undefined
                              ? ` • ${item.completedModulesCount ?? 0}/${item.totalModulesCount} modules`
                              : ""}
                          </p>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className="h-full bg-brand-primary transition-all"
                              style={{ width: `${item.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-text-secondary">
                          {item.lastLessonTitle
                            ? `Stopped at: ${item.lastLessonTitle}${
                                (item.lastPositionSeconds ?? 0) > 0
                                  ? ` (${formatPlaybackSeconds(item.lastPositionSeconds!)})`
                                  : ""
                              }`
                            : "Ready to start"}
                        </span>
                        <div className="flex gap-2">
                          {item.courseSlug ? (
                            <LinkButton
                              to={`/courses/${item.courseSlug}`}
                              variant="ghost"
                              size="sm"
                            >
                              Details
                            </LinkButton>
                          ) : null}
                          <LinkButton to={resumeTo} variant="primary" size="sm">
                            Continue
                          </LinkButton>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : null}

          {!isLoading && activeTab === "completed" ? (
            visibleCompleted.length === 0 ? (
              <p className="py-4 text-center text-sm text-text-secondary">
                {courseSearch || categoryFilter !== "all"
                  ? "No completed courses match your search."
                  : "Completed courses will appear here once you finish 100% of lessons and quizzes."}
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visibleCompleted.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-text-main">
                        {item.courseTitle ?? item.courseId}
                      </p>
                      <p className="mt-1 text-xs text-teal-700 dark:text-teal-300">
                        Completed • 100% ({item.totalLessonsSnapshot} lessons)
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.certificateNumber ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={downloadingCert === item.certificateNumber}
                            onClick={() => void handleDownloadCertificate(item.certificateNumber!)}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            {downloadingCert === item.certificateNumber ? "Saving..." : "PDF"}
                          </Button>
                          <LinkButton
                            to={`/certificates/${item.certificateNumber}`}
                            variant="outline"
                            size="sm"
                          >
                            Verify
                          </LinkButton>
                        </>
                      ) : null}
                      <LinkButton
                        to={`/learn/${item.courseSlug ?? item.courseId}`}
                        variant="ghost"
                        size="sm"
                      >
                        Review
                      </LinkButton>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : null}

          {!isLoading && activeTab === "certificates" ? (
            certificates.length === 0 ? (
              <p className="py-4 text-center text-sm text-text-secondary">
                No certificates earned yet. Complete all lessons and quizzes in an enrolled course
                to earn a verified certificate.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Award
                          className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                        <p className="truncate text-sm font-bold text-text-main">
                          {cert.courseTitleSnapshot}
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        ID: {cert.certificateNumber} • Issued{" "}
                        {formatDateOnly(cert.issuedAt, {
                          timeZone: user.timezone,
                          language: user.preferredLanguage,
                        })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {cert.isValid ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={downloadingCert === cert.certificateNumber}
                          onClick={() => void handleDownloadCertificate(cert.certificateNumber)}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          {downloadingCert === cert.certificateNumber
                            ? "Downloading..."
                            : "Download PDF"}
                        </Button>
                      ) : null}
                      <LinkButton
                        to={`/certificates/${cert.certificateNumber}`}
                        variant="outline"
                        size="sm"
                      >
                        Verify / Print
                      </LinkButton>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : null}
        </CardContent>
      </Card>

      {/* Recently Accessed Lessons */}
      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              <h2 className="text-base font-bold text-text-main">Recently Accessed Lessons</h2>
            </div>
            <span className="text-xs text-text-secondary">
              {recentLessons.length} recent item{recentLessons.length === 1 ? "" : "s"}
            </span>
          </div>

          {recentLessons.length === 0 ? (
            <p className="rounded-xl border border-border-subtle bg-surface-bg px-4 py-5 text-center text-xs text-text-secondary">
              Lessons you open inside the Course Player will appear here for quick one-click resume.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {recentLessons.slice(0, 6).map((item) => (
                <div
                  key={`${item.courseId}-${item.lessonId}`}
                  className="flex min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-xl border border-border-subtle bg-surface-bg p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex min-w-0 items-center gap-2">
                      {item.isCompleted ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileText
                          className="h-4 w-4 shrink-0 text-brand-primary"
                          aria-hidden="true"
                        />
                      )}
                      <p className="min-w-0 break-words text-sm font-semibold text-text-main sm:truncate">
                        {item.lessonTitle}
                      </p>
                    </div>
                    <p className="min-w-0 break-words text-xs text-text-secondary sm:truncate">
                      {item.courseTitle} • {item.sectionTitle}
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      {item.isCompleted
                        ? "Completed"
                        : item.lastPositionSeconds > 0
                          ? `Paused at ${formatPlaybackSeconds(item.lastPositionSeconds)}`
                          : "In progress"}
                      {item.durationMinutes > 0 ? ` • ${formatDuration(item.durationMinutes)}` : ""}
                      {" • "}
                      {formatDateTime(item.updatedAt, {
                        timeZone: user.timezone,
                        language: user.preferredLanguage,
                      })}
                    </p>
                  </div>
                  <LinkButton
                    to={`/learn/${item.courseSlug}?lesson=${encodeURIComponent(item.lessonId)}`}
                    variant="outline"
                    size="sm"
                  >
                    Open
                  </LinkButton>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Quiz Results & Pending Assignments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-main">Recent Quiz Results</h2>
              </div>
              <span className="text-xs text-text-secondary">
                {recentQuizResults.length} attempt{recentQuizResults.length === 1 ? "" : "s"}
              </span>
            </div>

            {recentQuizResults.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-surface-bg px-4 py-5 text-center text-xs text-text-secondary">
                No quiz attempts submitted yet. Graded quiz scores appear here automatically.
              </p>
            ) : (
              <div className="space-y-3">
                {recentQuizResults.slice(0, 5).map((quiz) => (
                  <div
                    key={quiz.attemptId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate font-bold text-text-main">{quiz.assessmentTitle}</p>
                      <p className="truncate text-text-secondary">
                        {quiz.courseTitle} • Attempt #{quiz.attemptNumber}
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        {formatDateTime(quiz.submittedAt, {
                          timeZone: user.timezone,
                          language: user.preferredLanguage,
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={quiz.passed ? "teal" : "amber"}>
                        {quiz.scorePercent}% (
                        {quiz.passed ? "Passed" : `Pass ${quiz.passingScorePercent}%`})
                      </Badge>
                      <LinkButton
                        to={`/learn/${quiz.courseSlug}?lesson=${encodeURIComponent(quiz.lessonId)}`}
                        variant="ghost"
                        size="sm"
                      >
                        Review
                      </LinkButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-main">Pending Assignments</h2>
              </div>
              <span className="text-xs text-text-secondary">
                {pendingAssignments.length} pending
              </span>
            </div>

            {pendingAssignments.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-surface-bg px-4 py-5 text-center text-xs text-text-secondary">
                No pending course assignments at the moment.
              </p>
            ) : (
              <div className="space-y-3">
                {pendingAssignments.map((item) => (
                  <div
                    key={item.assignmentId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-bold text-text-main">{item.title}</p>
                        <Badge
                          tone={
                            item.status === "graded"
                              ? "teal"
                              : item.status === "needs_revision"
                                ? "amber"
                                : item.status === "submitted"
                                  ? "blue"
                                  : "neutral"
                          }
                        >
                          {item.status === "graded"
                            ? `Graded${typeof item.score === "number" && item.maxPoints ? ` (${item.score}/${item.maxPoints})` : ""}`
                            : item.status === "needs_revision"
                              ? "Needs Revision"
                              : item.status === "submitted"
                                ? "Submitted"
                                : "Pending"}
                        </Badge>
                      </div>
                      <p className="truncate text-text-secondary">
                        {item.courseTitle}
                        {item.dueAt
                          ? ` • Due ${formatDateOnly(item.dueAt, { timeZone: user.timezone, language: user.preferredLanguage })}`
                          : ""}
                      </p>
                    </div>
                    <LinkButton
                      to={`/learn/${item.courseSlug}${item.lessonId ? `?lesson=${encodeURIComponent(item.lessonId)}` : ""}`}
                      variant="outline"
                      size="sm"
                    >
                      Open
                    </LinkButton>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Live Classes */}
      {upcomingLive.length > 0 ? (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                <h2 className="text-base font-bold text-text-main">Upcoming Live Classes</h2>
              </div>
              <LinkButton to="/live-classes" variant="ghost" size="sm">
                View All
              </LinkButton>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {upcomingLive.map((session) => (
                <div
                  key={session.id}
                  className="rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                >
                  <p className="font-bold text-text-main">{session.title}</p>
                  <p className="mt-1 text-text-secondary">
                    {formatDateTime(session.scheduledStartAt, {
                      timeZone: user.timezone,
                      language: user.preferredLanguage,
                    })}
                  </p>
                  <LinkButton
                    to="/live-classes"
                    variant="outline"
                    size="sm"
                    className="mt-2.5 w-full"
                  >
                    Open Live Lobby
                  </LinkButton>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
