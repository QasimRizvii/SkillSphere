import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { CertificateDto, EnrollmentDto, LiveSessionDto } from "@skillsphere/shared-types";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Download,
  MailWarning,
  PlayCircle,
  Shield,
  Sparkles,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { LoadingState } from "@/components/common/StateFeedback";
import { ApiClientError } from "@/services/apiClient";
import { resendVerificationEmail } from "@/services/authService";
import { listLiveSessions } from "@/services/communityService";
import {
  downloadCertificatePdf,
  listMyCertificates,
  listMyEnrollments,
} from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";
import { resolveMediaSrc } from "@/utils/courseFormat";
import { formatDateOnly, formatDateTime } from "@/utils/dateTime";

type DashboardTab = "in_progress" | "completed" | "certificates";

export function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  const requestedTab = searchParams.get("tab");
  const initialTab: DashboardTab =
    requestedTab === "completed" || requestedTab === "certificates" ? requestedTab : "in_progress";
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [enrollments, setEnrollments] = useState<EnrollmentDto[]>([]);
  const [certificates, setCertificates] = useState<CertificateDto[]>([]);
  const [upcomingLive, setUpcomingLive] = useState<LiveSessionDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [downloadingCert, setDownloadingCert] = useState<string | null>(null);
  const [courseSearch, setCourseSearch] = useState("");
  const [courseSort, setCourseSort] = useState<"recent" | "progress" | "title">("recent");

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab === "in_progress" || paramTab === "completed" || paramTab === "certificates") {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const handleSelectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  const loadDashboardData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setLoadError(null);
    const [enrRes, certRes, liveRes] = await Promise.allSettled([
      listMyEnrollments(),
      listMyCertificates(),
      listLiveSessions({ filter: "all", status: "scheduled" }),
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
    if (liveRes.status === "fulfilled") {
      setUpcomingLive(liveRes.value.slice(0, 3));
    }
    if (errors.length > 0) {
      setLoadError(`Could not load your ${errors.join(" and ")}. Please retry.`);
    }
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadDashboardData();
  }, [user, loadDashboardData]);

  const handleResendVerification = async () => {
    if (!user) return;
    setIsResending(true);
    setActionError(null);
    try {
      const msg = await resendVerificationEmail({ email: user.email });
      setResendStatus(msg);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Could not send verification email.",
      );
    } finally {
      setIsResending(false);
    }
  };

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

  const inProgress = enrollments.filter((e) => e.status === "active");
  const completed = enrollments.filter((e) => e.status === "completed");
  const avgProgress = useMemo(() => {
    if (enrollments.length === 0) return 0;
    const total = enrollments.reduce((sum, e) => sum + (e.progressPercent ?? 0), 0);
    return Math.round(total / enrollments.length);
  }, [enrollments]);

  const filterAndSort = useCallback(
    (items: EnrollmentDto[]) => {
      const q = courseSearch.trim().toLowerCase();
      const filtered = q
        ? items.filter((e) => (e.courseTitle ?? e.courseId).toLowerCase().includes(q))
        : [...items];
      if (courseSort === "progress") {
        filtered.sort((a, b) => b.progressPercent - a.progressPercent);
      } else if (courseSort === "title") {
        filtered.sort((a, b) => (a.courseTitle ?? "").localeCompare(b.courseTitle ?? ""));
      }
      return filtered;
    },
    [courseSearch, courseSort],
  );

  const visibleInProgress = useMemo(() => filterAndSort(inProgress), [filterAndSort, inProgress]);
  const visibleCompleted = useMemo(() => filterAndSort(completed), [filterAndSort, completed]);

  if (!user) {
    return null;
  }

  const continueEnrollment = inProgress[0] ?? null;

  return (
    <>
      <PageMeta
        title="Learner Dashboard"
        description="Continue enrolled courses, track lesson progress, view certificates, and manage your account."
      />

      <section className="border-b border-border-subtle bg-surface-card py-12">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Learner Command Center"
            eyebrowTone="violet"
            title={`Welcome, ${user.fullName}`}
            description="Track active courses, resume lessons where you left off, and access earned certificates."
            action={
              <div className="flex flex-wrap gap-2">
                <LinkButton to="/courses" variant="outline" size="sm">
                  Browse Courses
                </LinkButton>
                <LinkButton to="/ai-hub" variant="outline" size="sm">
                  AI Learning Hub
                </LinkButton>
                <LinkButton to="/profile" variant="primary" size="sm">
                  Manage Profile & Security
                </LinkButton>
              </div>
            }
          />
        </Container>
      </section>

      <section className="py-10 sm:py-12">
        <Container className="space-y-6">
          {!user.isEmailVerified ? (
            <div
              role="status"
              className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/40 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <MailWarning
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    Email verification pending
                  </h2>
                  <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                    {resendStatus ??
                      "Verify your email address to unlock protected account actions and educator applications."}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleResendVerification}
                disabled={isResending}
              >
                {isResending ? "Dispatching…" : "Resend Verification"}
              </Button>
            </div>
          ) : null}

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
                  <Award
                    className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400"
                    aria-hidden="true"
                  />
                  Certificates
                </p>
                <p className="mt-1 text-2xl font-extrabold text-text-main">{certificates.length}</p>
              </CardContent>
            </Card>
          </div>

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
                    <Badge tone="violet">Continue Learning</Badge>
                    <h2 className="text-lg font-bold text-text-main">
                      {continueEnrollment.courseTitle ?? "Enrolled Course"}
                    </h2>
                    <p className="text-xs text-text-secondary">
                      {continueEnrollment.completedLessonsCount} of{" "}
                      {continueEnrollment.totalLessonsSnapshot} lessons completed (
                      {continueEnrollment.progressPercent}%)
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <LinkButton
                    to={`/learn/${continueEnrollment.courseSlug ?? continueEnrollment.courseId}`}
                    variant="primary"
                    size="sm"
                  >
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

          {/* My Learning Tabs */}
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
                  <div className="sm:col-span-8">
                    <Input
                      label="Filter courses"
                      type="search"
                      placeholder="Filter your enrolled courses..."
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Select
                      label="Sort by"
                      value={courseSort}
                      onChange={(e) =>
                        setCourseSort(e.target.value as "recent" | "progress" | "title")
                      }
                    >
                      <option value="recent">Recently Enrolled</option>
                      <option value="progress">Highest Progress</option>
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
                      {courseSearch
                        ? "No enrolled courses match your search"
                        : "No courses currently in progress"}
                    </p>
                    <p className="mt-1 text-xs text-text-secondary">
                      {courseSearch
                        ? "Clear your filter or browse the catalog for more courses."
                        : "Enroll in a free published course to start tracking lessons and quizzes."}
                    </p>
                    <div className="mt-4">
                      {courseSearch ? (
                        <Button variant="outline" size="sm" onClick={() => setCourseSearch("")}>
                          Clear Filter
                        </Button>
                      ) : (
                        <LinkButton to="/courses?price=free" variant="outline" size="sm">
                          Explore Free Courses
                        </LinkButton>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {visibleInProgress.map((item) => {
                      const thumb = resolveMediaSrc(item.thumbnailUrl ?? null);
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                        >
                          <div className="flex gap-3">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={item.courseTitle ?? "Course thumbnail"}
                                className="h-14 w-20 shrink-0 rounded-lg object-cover ring-1 ring-border-subtle"
                              />
                            ) : null}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="truncate text-sm font-bold text-text-main">
                                  {item.courseTitle ?? item.courseId}
                                </h3>
                                <Badge tone="blue">{item.progressPercent}%</Badge>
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
                          <div className="flex justify-end">
                            <LinkButton
                              to={`/learn/${item.courseSlug ?? item.courseId}`}
                              variant="primary"
                              size="sm"
                            >
                              Continue
                            </LinkButton>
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
                    {courseSearch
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
                                onClick={() =>
                                  void handleDownloadCertificate(item.certificateNumber!)
                                }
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
                    No certificates earned yet. Complete all lessons and quizzes in an enrolled
                    course to earn a verified certificate.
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

          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardContent>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-text-main">Learner Capability</h2>
                <div className="mt-2">
                  <Badge tone={user.capabilities.learner ? "teal" : "neutral"}>
                    {user.capabilities.learner ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-text-secondary">
                  Enables free course enrollments, interactive quiz assessments, progress tracking,
                  and verifiable certificates.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-text-main">Teacher Capability</h2>
                <div className="mt-2">
                  <Badge tone={user.capabilities.teacher ? "teal" : "neutral"}>
                    {user.capabilities.teacher
                      ? "Approved Educator"
                      : `Status: ${user.teacherStatus.replace("_", " ")}`}
                  </Badge>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-text-secondary">
                  {user.capabilities.teacher
                    ? "Your verified educator profile is active alongside your learner account."
                    : "Submit your educator profile and verification documents to unlock teaching access."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {user.capabilities.teacher ? (
                    <LinkButton to="/teacher/dashboard" variant="primary" size="sm">
                      Open Teacher Dashboard
                    </LinkButton>
                  ) : (
                    <LinkButton to="/teach/apply" variant="outline" size="sm">
                      {user.teacherStatus === "none" ? "Apply to Teach" : "View Application Status"}
                    </LinkButton>
                  )}
                  {user.adminRole === "admin" || user.adminRole === "super_admin" ? (
                    <LinkButton to="/admin?section=teachers" variant="ghost" size="sm">
                      Admin Portal
                    </LinkButton>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700 dark:text-teal-300">
                  <Shield className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-text-main">Account & Security</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone={user.isEmailVerified ? "teal" : "amber"}>
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    {user.isEmailVerified ? "Email Verified" : "Unverified"}
                  </Badge>
                  <Badge tone={user.mfaEnabled ? "teal" : "neutral"}>
                    2FA: {user.mfaEnabled ? "Active" : "Off"}
                  </Badge>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-text-secondary">
                  Administrative privileges remain strictly separated from learner and teacher
                  capabilities.
                </p>
              </CardContent>
            </Card>
          </div>
        </Container>
      </section>
    </>
  );
}
