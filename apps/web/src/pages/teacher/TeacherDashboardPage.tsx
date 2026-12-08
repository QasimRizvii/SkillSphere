import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  AssignmentSubmissionDto,
  AssignmentSubmissionStatus,
  CourseStatus,
  CourseSummaryDto,
  LiveAttendanceDto,
  LiveSessionAccessMode,
  LiveSessionDto,
  NotificationDto,
  TeacherCourseEngagementDto,
  TeacherEarningsSummaryDto,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import {
  Award,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Plus,
  Users,
  Video,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { LoadingState } from "@/components/common/StateFeedback";
import { ApiClientError } from "@/services/apiClient";
import { getTeacherEarnings } from "@/services/billingService";
import {
  createTeacherLiveSession,
  getTeacherLiveAttendance,
  listNotifications,
  listTeacherLiveSessions,
  updateTeacherLiveSessionStatus,
} from "@/services/communityService";
import { listTeacherCourses } from "@/services/courseService";
import {
  downloadTeacherSubmissionAttachment,
  getTeacherCourseEngagement,
  gradeTeacherAssignmentSubmission,
  listTeacherAssignmentSubmissions,
} from "@/services/learningService";
import { getMyTeacherProfile } from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";
import { formatCoursePrice, formatDuration } from "@/utils/courseFormat";
import { formatDateOnly, formatDateTime } from "@/utils/dateTime";

type TeacherTab =
  "overview" | "courses" | "students" | "live" | "assignments" | "earnings" | "analytics";

const TEACHER_TABS: Array<{ id: TeacherTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "courses", label: "My Courses" },
  { id: "students", label: "Students & Engagement" },
  { id: "live", label: "Live Classes" },
  { id: "assignments", label: "Assignments & Quizzes" },
  { id: "earnings", label: "Earnings" },
  { id: "analytics", label: "Analytics" },
];

const COURSE_STATUS_TONE: Record<CourseStatus, "neutral" | "blue" | "teal" | "amber" | "violet"> = {
  draft: "neutral",
  pending_review: "blue",
  published: "teal",
  rejected: "amber",
  suspended: "violet",
  archived: "neutral",
};

function defaultStartLocalInput(): string {
  const dt = new Date(Date.now() + 3_600_000);
  const offset = dt.getTimezoneOffset();
  const local = new Date(dt.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

export function TeacherDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") as TeacherTab | null;
  const activeTab: TeacherTab = TEACHER_TABS.some((t) => t.id === rawTab) ? rawTab! : "overview";

  const [profile, setProfile] = useState<TeacherProfileDto | null>(null);
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [engagement, setEngagement] = useState<TeacherCourseEngagementDto | null>(null);
  const [engagementLoading, setEngagementLoading] = useState(false);
  const [engagementError, setEngagementError] = useState<string | null>(null);
  const [selectedAnalyticsCourseId, setSelectedAnalyticsCourseId] = useState<string>("");
  const [inlineEngagement, setInlineEngagement] = useState<TeacherCourseEngagementDto | null>(null);
  const [inlineEngagementBusy, setInlineEngagementBusy] = useState(false);

  const [liveSessions, setLiveSessions] = useState<LiveSessionDto[]>([]);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveDescription, setLiveDescription] = useState("");
  const [liveCourseId, setLiveCourseId] = useState("");
  const [liveStartAt, setLiveStartAt] = useState(defaultStartLocalInput);
  const [liveDurationMinutes, setLiveDurationMinutes] = useState("60");
  const [liveAccessMode, setLiveAccessMode] = useState<LiveSessionAccessMode>("public_free");
  const [liveMaxSeats, setLiveMaxSeats] = useState("40");
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [attendanceModalTitle, setAttendanceModalTitle] = useState<string | null>(null);
  const [attendanceRoster, setAttendanceRoster] = useState<LiveAttendanceDto[]>([]);
  const [earnings, setEarnings] = useState<TeacherEarningsSummaryDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignmentSubmissions, setAssignmentSubmissions] = useState<AssignmentSubmissionDto[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);
  const [gradingSubmission, setGradingSubmission] = useState<AssignmentSubmissionDto | null>(null);
  const [gradeStatus, setGradeStatus] =
    useState<Exclude<AssignmentSubmissionStatus, "submitted">>("graded");
  const [gradeScore, setGradeScore] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [gradeBusy, setGradeBusy] = useState(false);

  const setTab = (nextTab: TeacherTab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", nextTab);
    setSearchParams(next, { replace: true });
  };

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const [profileRes, coursesRes, liveRes, earningsRes, notifRes] = await Promise.allSettled([
      getMyTeacherProfile(),
      listTeacherCourses(),
      listTeacherLiveSessions(),
      getTeacherEarnings(),
      listNotifications(),
    ]);

    const failures: string[] = [];
    if (profileRes.status === "fulfilled") {
      setProfile(profileRes.value);
    } else {
      failures.push("profile");
    }
    if (coursesRes.status === "fulfilled") {
      setCourses(coursesRes.value);
      if (coursesRes.value[0]?.id) {
        setSelectedAnalyticsCourseId((prev) => prev || coursesRes.value[0]!.id);
      }
    } else {
      failures.push("courses");
    }
    if (liveRes.status === "fulfilled") {
      setLiveSessions(liveRes.value);
    } else {
      failures.push("live classes");
    }
    if (earningsRes.status === "fulfilled") {
      setEarnings(earningsRes.value);
    }
    if (notifRes.status === "fulfilled") {
      setNotifications(notifRes.value.notifications.slice(0, 5));
    }

    if (failures.length > 0) {
      setError(`Some educator data failed to load (${failures.join(", ")}). Please retry.`);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!selectedAnalyticsCourseId || (activeTab !== "students" && activeTab !== "analytics")) {
      return;
    }
    let active = true;
    setInlineEngagementBusy(true);
    getTeacherCourseEngagement(selectedAnalyticsCourseId)
      .then((res) => {
        if (active) setInlineEngagement(res);
      })
      .catch(() => {
        if (active) setInlineEngagement(null);
      })
      .finally(() => {
        if (active) setInlineEngagementBusy(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAnalyticsCourseId, activeTab]);

  useEffect(() => {
    if (!selectedAnalyticsCourseId || activeTab !== "assignments") {
      return;
    }
    let active = true;
    setSubmissionsLoading(true);
    setSubmissionError(null);
    listTeacherAssignmentSubmissions(selectedAnalyticsCourseId)
      .then((items) => {
        if (active) setAssignmentSubmissions(items);
      })
      .catch((err) => {
        if (active) {
          setSubmissionError(
            err instanceof ApiClientError ? err.message : "Could not load submissions.",
          );
        }
      })
      .finally(() => {
        if (active) setSubmissionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAnalyticsCourseId, activeTab]);

  const openGradeModal = (sub: AssignmentSubmissionDto) => {
    setSubmissionError(null);
    setSubmissionNotice(null);
    setGradingSubmission(sub);
    setGradeStatus(sub.status === "needs_revision" ? "needs_revision" : "graded");
    setGradeScore(sub.score !== null ? String(sub.score) : String(sub.maxPoints ?? 100));
    setGradeFeedback(sub.feedback ?? "");
  };

  const handleSaveGrade = async () => {
    if (!gradingSubmission) return;
    setSubmissionError(null);
    setSubmissionNotice(null);
    setGradeBusy(true);
    try {
      const updated = await gradeTeacherAssignmentSubmission(
        gradingSubmission.courseId,
        gradingSubmission.id,
        {
          status: gradeStatus,
          score: gradeStatus === "graded" ? Number(gradeScore) : null,
          feedback: gradeFeedback.trim(),
        },
      );
      setAssignmentSubmissions((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setGradingSubmission(null);
      setSubmissionNotice(
        gradeStatus === "graded"
          ? `Graded submission for ${updated.studentName ?? "student"}.`
          : `Requested revision from ${updated.studentName ?? "student"}.`,
      );
    } catch (err) {
      setSubmissionError(
        err instanceof ApiClientError ? err.message : "Could not save assignment grade.",
      );
    } finally {
      setGradeBusy(false);
    }
  };

  const handleOpenCourseEngagement = async (courseId: string) => {
    setEngagementError(null);
    setEngagementLoading(true);
    try {
      const data = await getTeacherCourseEngagement(courseId);
      setEngagement(data);
    } catch (err) {
      setEngagementError(err instanceof Error ? err.message : "Could not load analytics.");
    } finally {
      setEngagementLoading(false);
    }
  };

  const handleCreateLiveSession = async () => {
    setLiveError(null);
    setLiveNotice(null);
    if (!liveTitle.trim() || !liveDescription.trim()) {
      setLiveError("Enter both a session title and agenda description before scheduling.");
      return;
    }
    const parsedStart = new Date(liveStartAt);
    if (Number.isNaN(parsedStart.getTime())) {
      setLiveError("Please select a valid date and time for this live class.");
      return;
    }

    setLiveBusy(true);
    try {
      const created = await createTeacherLiveSession({
        title: liveTitle.trim(),
        description: liveDescription.trim(),
        courseId: liveCourseId || null,
        scheduledStartAt: parsedStart.toISOString(),
        durationMinutes: Math.min(240, Math.max(15, Number(liveDurationMinutes) || 60)),
        maxSeats: Math.max(1, Number(liveMaxSeats) || 40),
        accessMode: liveCourseId ? liveAccessMode : "public_free",
      });
      setLiveSessions((prev) => [created, ...prev]);
      setLiveTitle("");
      setLiveDescription("");
      setLiveNotice(`Live class "${created.title}" scheduled.`);
    } catch (err) {
      setLiveError(err instanceof ApiClientError ? err.message : "Could not schedule live class.");
    } finally {
      setLiveBusy(false);
    }
  };

  const handleLiveStatusChange = async (sessionId: string, status: "live" | "ended") => {
    setLiveError(null);
    setLiveNotice(null);
    try {
      const updated = await updateTeacherLiveSessionStatus(sessionId, { status });
      setLiveSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
      setLiveNotice(`Live session updated to "${updated.status}".`);
    } catch (err) {
      setLiveError(
        err instanceof ApiClientError ? err.message : "Could not update session status.",
      );
    }
  };

  const handleOpenAttendance = async (session: LiveSessionDto) => {
    setLiveError(null);
    try {
      const list = await getTeacherLiveAttendance(session.id);
      setAttendanceRoster(list);
      setAttendanceModalTitle(session.title);
    } catch (err) {
      setLiveError(err instanceof ApiClientError ? err.message : "Could not load attendance.");
    }
  };

  const stats = useMemo(() => {
    const publishedCount = courses.filter((c) => c.status === "published").length;
    const pendingCount = courses.filter((c) => c.status === "pending_review").length;
    const totalStudents = courses.reduce((sum, c) => sum + (c.enrollmentCount ?? 0), 0);
    const upcomingLiveCount = liveSessions.filter((s) => s.status !== "ended").length;
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    const currentMonthPoint = earnings?.monthlyEarnings?.find((m) => m.month === currentMonthKey);
    const monthlyNet = currentMonthPoint?.netEarnings ?? 0;
    return {
      publishedCount,
      pendingCount,
      totalStudents,
      upcomingLiveCount,
      monthlyNet,
    };
  }, [courses, liveSessions, earnings]);

  if (!user) return null;

  const displayedSessions = showAllSessions ? liveSessions : liveSessions.slice(0, 4);

  const renderCoursesCard = () => (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-text-main">My Courses</h2>
            <p className="text-xs text-text-secondary">
              Draft, structure curricula, and submit courses for SkillSphere moderation.
            </p>
          </div>
          <LinkButton to="/teacher/courses/new" variant="outline" size="sm">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Course
          </LinkButton>
        </div>

        {courses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-subtle bg-surface-bg p-6 text-center">
            <BookOpen className="mx-auto h-6 w-6 text-brand-primary" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-text-main">No courses created yet</p>
            <p className="mt-1 text-xs text-text-secondary">
              Launch your first draft with structured sections, preview lessons, and clear learning
              outcomes.
            </p>
            <div className="mt-4">
              <LinkButton to="/teacher/courses/new" variant="primary" size="sm">
                Create Your First Course
              </LinkButton>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
            {courses.map((course) => (
              <div
                key={course.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-bold text-text-main">{course.title}</h3>
                    <Badge tone={COURSE_STATUS_TONE[course.status]}>
                      {course.status.replace("_", " ")}
                    </Badge>
                    <Badge tone={course.pricing.isFree ? "teal" : "amber"}>
                      {formatCoursePrice(course)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    {course.categoryName ?? "Uncategorized"} • {course.totalLessons} lessons •{" "}
                    {formatDuration(course.totalDurationMinutes)} • {course.enrollmentCount}{" "}
                    students
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleOpenCourseEngagement(course.id)}
                  >
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Engagement
                  </Button>
                  {course.status === "published" ? (
                    <LinkButton to={`/courses/${course.slug}`} variant="ghost" size="sm">
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      View Live
                    </LinkButton>
                  ) : null}
                  <LinkButton to={`/teacher/courses/${course.id}/edit`} variant="outline" size="sm">
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    {course.status === "draft" || course.status === "rejected"
                      ? "Edit Course"
                      : "Inspect"}
                  </LinkButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderLiveStudioCard = () => (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
              <CalendarClock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-text-main">Live Classes Studio</h3>
              <p className="text-xs text-text-secondary">
                Schedule workshops, start classrooms, and review attendance.
              </p>
            </div>
          </div>
          <LinkButton to="/live-classes" variant="outline" size="sm">
            <Video className="h-3.5 w-3.5" />
            Lobby
          </LinkButton>
        </div>

        {liveNotice ? (
          <p role="status" className="text-xs font-medium text-teal-700 dark:text-teal-300">
            {liveNotice}
          </p>
        ) : null}
        {liveError ? (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {liveError}
          </p>
        ) : null}

        <div className="space-y-2.5 rounded-xl border border-border-subtle bg-surface-bg p-3.5">
          <Input
            label="Session Title"
            placeholder="Weekly Office Hours & Live Q&A"
            value={liveTitle}
            onChange={(e) => setLiveTitle(e.target.value)}
          />
          <Textarea
            label="Description"
            rows={2}
            placeholder="Agenda and prerequisites for learners..."
            value={liveDescription}
            onChange={(e) => setLiveDescription(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              label="Start Date & Time"
              type="datetime-local"
              value={liveStartAt}
              onChange={(e) => setLiveStartAt(e.target.value)}
            />
            <Input
              label="Duration (minutes)"
              type="number"
              min={15}
              max={240}
              value={liveDurationMinutes}
              onChange={(e) => setLiveDurationMinutes(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Select
              label="Linked Course"
              value={liveCourseId}
              onChange={(e) => setLiveCourseId(e.target.value)}
            >
              <option value="">Open Community Session</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
            <Input
              label="Max Seats"
              type="number"
              min={1}
              max={500}
              value={liveMaxSeats}
              onChange={(e) => setLiveMaxSeats(e.target.value)}
            />
          </div>
          {liveCourseId ? (
            <Select
              label="Access Mode"
              value={liveAccessMode}
              onChange={(e) => setLiveAccessMode(e.target.value as LiveSessionAccessMode)}
            >
              <option value="public_free">Open Free</option>
              <option value="enrolled_only">Enrolled Learners Only</option>
            </Select>
          ) : null}
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={liveBusy}
            onClick={() => void handleCreateLiveSession()}
          >
            {liveBusy ? "Scheduling..." : "Schedule Live Session"}
          </Button>
        </div>

        {liveSessions.length > 0 ? (
          <div className="space-y-2">
            {displayedSessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-text-main">{session.title}</p>
                  <p className="text-text-secondary">
                    {session.status} • {session.registeredCount}/{session.maxSeats} registered •{" "}
                    {formatDateTime(session.scheduledStartAt, { timeZone: user.timezone })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {session.status === "scheduled" ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => void handleLiveStatusChange(session.id, "live")}
                    >
                      Start Live
                    </Button>
                  ) : null}
                  {session.status === "live" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleLiveStatusChange(session.id, "ended")}
                    >
                      End Session
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleOpenAttendance(session)}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Attendance
                  </Button>
                </div>
              </div>
            ))}
            {liveSessions.length > 4 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowAllSessions((v) => !v)}
              >
                {showAllSessions
                  ? "Show fewer sessions"
                  : `Show all ${liveSessions.length} sessions`}
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );

  const renderEarningsCard = () => (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700 dark:text-teal-300">
            <Banknote className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-text-main">Earnings &amp; Payouts</h3>
            <p className="text-xs text-text-secondary">
              {100 - (earnings?.commissionPercent ?? 20)}% educator share after{" "}
              {earnings?.commissionPercent ?? 20}% platform fee.
            </p>
          </div>
        </div>

        {earnings ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                <p className="text-base font-bold text-text-main">₹{earnings.totalGrossRevenue}</p>
                <p className="text-[11px] text-text-secondary">Gross Sales</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                <p className="text-base font-bold text-text-main">₹{earnings.totalNetEarnings}</p>
                <p className="text-[11px] text-text-secondary">Net Earnings</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                <p className="text-base font-bold text-teal-700 dark:text-teal-300">
                  ₹{earnings.availableBalance}
                </p>
                <p className="text-[11px] text-text-secondary">Available</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                <p className="text-base font-bold text-text-main">₹{earnings.totalPaidOut}</p>
                <p className="text-[11px] text-text-secondary">Paid Out</p>
              </div>
            </div>

            {earnings.monthlyEarnings && earnings.monthlyEarnings.length > 0 ? (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-text-main">Monthly Net Earnings</p>
                <div className="space-y-1.5">
                  {earnings.monthlyEarnings.map((m) => (
                    <div
                      key={m.month}
                      className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                    >
                      <span className="font-medium text-text-main">
                        {m.month} ({m.paidOrdersCount} orders)
                      </span>
                      <strong className="text-teal-700 dark:text-teal-300">
                        ₹{m.netEarnings} net (₹{m.grossRevenue} gross)
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {earnings.courseBreakdown.length > 0 ? (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-text-main">Course Revenue Breakdown</p>
                {earnings.courseBreakdown.map((item) => (
                  <div
                    key={item.courseId}
                    className="flex items-center justify-between rounded-lg border border-border-subtle px-3 py-2"
                  >
                    <span className="truncate font-medium text-text-main">
                      {item.courseTitle} ({item.paidOrdersCount} paid)
                    </span>
                    <strong className="text-teal-700 dark:text-teal-300">
                      {item.currency} {item.netEarnings} net
                    </strong>
                  </div>
                ))}
              </div>
            ) : null}

            {earnings.payouts.length > 0 ? (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-text-main">Payout Settlements</p>
                {earnings.payouts.map((po) => (
                  <div
                    key={po.id}
                    className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                  >
                    <span>
                      {po.payoutReference || po.id} • {po.status}
                    </span>
                    <strong className="text-text-main">
                      {po.currency} {po.amount} •{" "}
                      {formatDateOnly(po.paidAt ?? po.createdAt, { timeZone: user.timezone })}
                    </strong>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-text-secondary">
            Verified course sales and educator payout settlements appear here automatically.
          </p>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Teacher Dashboard"
        description="Your verified SkillSphere educator workspace and course authoring studio."
      />
      <Container className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Educator Studio"
            title={`Welcome, ${profile?.displayName ?? user.fullName}`}
            description="Create courses, track learner progress & engagement, schedule live classes, and monitor earnings."
          />
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/teacher/courses/new" variant="primary" size="sm">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create New Course
            </LinkButton>
            <LinkButton to="/teach/apply" variant="outline" size="sm">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              View Application
            </LinkButton>
            <LinkButton to="/dashboard" variant="outline" size="sm">
              Switch to Learner Dashboard
            </LinkButton>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void loadWorkspace()}>
              Retry
            </Button>
          </div>
        ) : null}

        {/* Educator KPI Strip */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Card className="p-4">
            <CardContent className="p-0">
              <p className="text-[11px] font-medium text-text-secondary">Total Students</p>
              <p className="mt-1 text-xl font-extrabold text-text-main">{stats.totalStudents}</p>
            </CardContent>
          </Card>
          <Card className="p-4">
            <CardContent className="p-0">
              <p className="text-[11px] font-medium text-text-secondary">Total Courses</p>
              <p className="mt-1 text-xl font-extrabold text-text-main">{courses.length}</p>
            </CardContent>
          </Card>
          <Card className="p-4">
            <CardContent className="p-0">
              <p className="text-[11px] font-medium text-text-secondary">Published</p>
              <p className="mt-1 text-xl font-extrabold text-teal-700 dark:text-teal-300">
                {stats.publishedCount}
              </p>
            </CardContent>
          </Card>
          <Card className="p-4">
            <CardContent className="p-0">
              <p className="text-[11px] font-medium text-text-secondary">Pending Approval</p>
              <p className="mt-1 text-xl font-extrabold text-brand-primary">{stats.pendingCount}</p>
            </CardContent>
          </Card>
          <Card className="p-4">
            <CardContent className="p-0">
              <p className="text-[11px] font-medium text-text-secondary">This Month (Net)</p>
              <p className="mt-1 text-xl font-extrabold text-text-main">₹{stats.monthlyNet}</p>
            </CardContent>
          </Card>
          <Card className="p-4">
            <CardContent className="p-0">
              <p className="text-[11px] font-medium text-text-secondary">Upcoming Live</p>
              <p className="mt-1 text-xl font-extrabold text-text-main">
                {stats.upcomingLiveCount}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Workspace Tab Navigation */}
        <div
          role="tablist"
          aria-label="Teacher studio sections"
          className="flex flex-wrap gap-2 border-b border-border-subtle pb-3"
        >
          {TEACHER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-brand-primary text-white shadow-sm"
                  : "border border-border-subtle bg-surface-card text-text-secondary hover:text-text-main"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isLoading ? <LoadingState title="Loading verified educator workspace..." /> : null}

        {activeTab === "overview" ? (
          <>
            {profile ? (
              <Card>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
                        <Award className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-text-main">{profile.displayName}</h2>
                        <p className="text-sm text-text-secondary">{profile.headline}</p>
                      </div>
                    </div>
                    <Badge tone="teal">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verified Educator
                    </Badge>
                  </div>

                  <p className="text-sm leading-relaxed text-text-secondary">{profile.bio}</p>

                  <div className="flex flex-wrap gap-2">
                    {profile.expertiseAreas.map((area) => (
                      <Badge key={area} tone="violet">
                        {area}
                      </Badge>
                    ))}
                    {profile.languages.map((lang) => (
                      <Badge key={lang} tone="blue">
                        {lang}
                      </Badge>
                    ))}
                  </div>

                  {profile.qualificationsSummary ? (
                    <p className="text-xs text-text-secondary">
                      <span className="font-semibold text-text-main">Qualifications:</span>{" "}
                      {profile.qualificationsSummary}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {renderCoursesCard()}

            <div className="grid gap-6 md:grid-cols-2">
              {renderLiveStudioCard()}
              {renderEarningsCard()}
            </div>

            {notifications.length > 0 ? (
              <Card>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                    <h3 className="text-base font-bold text-text-main">Recent Notifications</h3>
                  </div>
                  <div className="divide-y divide-border-subtle">
                    {notifications.map((n) => (
                      <div key={n.id} className="py-2.5 text-xs">
                        <p className="font-semibold text-text-main">{n.title}</p>
                        <p className="mt-0.5 text-text-secondary">{n.body}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </>
        ) : null}

        {activeTab === "courses" ? renderCoursesCard() : null}
        {activeTab === "live" ? renderLiveStudioCard() : null}
        {activeTab === "earnings" ? renderEarningsCard() : null}

        {activeTab === "assignments" ? (
          <div className="space-y-6">
            <Card>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                      <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-text-main">
                        Assessments, Quizzes &amp; Completion Rules
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Configure server-graded quizzes, assignment briefs, and passing rules per
                        course inside Course Studio.
                      </p>
                    </div>
                  </div>
                  <LinkButton to="/teacher/courses/new" variant="outline" size="sm">
                    Create Course Quiz
                  </LinkButton>
                </div>
                {courses.length === 0 ? (
                  <p className="text-sm text-text-secondary">
                    Create a course first to add lesson quizzes and assignment briefs.
                  </p>
                ) : (
                  <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                    {courses.map((course) => (
                      <div
                        key={course.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                      >
                        <div>
                          <p className="text-sm font-bold text-text-main">{course.title}</p>
                          <p className="mt-0.5 text-text-secondary">
                            {course.totalLessons} lessons • {course.status.replace("_", " ")}
                          </p>
                        </div>
                        <LinkButton
                          to={`/teacher/courses/${course.id}/edit`}
                          variant="outline"
                          size="sm"
                        >
                          Manage Quizzes &amp; Rules
                        </LinkButton>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-text-main">
                      Student Assignment Submissions Queue
                    </h3>
                    <p className="text-xs text-text-secondary">
                      Review uploaded files and written responses, award scores, or request
                      revisions.
                    </p>
                  </div>
                  {courses.length > 0 ? (
                    <div className="w-full sm:w-72">
                      <Select
                        label="Filter Submissions by Course"
                        value={selectedAnalyticsCourseId}
                        onChange={(e) => setSelectedAnalyticsCourseId(e.target.value)}
                      >
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}
                </div>

                {submissionNotice ? (
                  <div
                    role="status"
                    className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900"
                  >
                    {submissionNotice}
                  </div>
                ) : null}
                {submissionError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {submissionError}
                  </div>
                ) : null}

                {submissionsLoading ? (
                  <p className="text-xs text-text-secondary">Loading submissions...</p>
                ) : assignmentSubmissions.length === 0 ? (
                  <p className="rounded-xl border border-border-subtle bg-surface-bg px-4 py-6 text-center text-xs text-text-secondary">
                    No student assignment submissions received for this course yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {assignmentSubmissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="space-y-2.5 rounded-xl border border-border-subtle bg-surface-bg p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-text-main">
                              {sub.assignmentTitle ?? "Course Assignment"}
                            </p>
                            <p className="mt-0.5 text-text-secondary">
                              Student: <strong>{sub.studentName ?? sub.userId}</strong>
                              {sub.studentEmail ? ` (${sub.studentEmail})` : ""} • Submitted{" "}
                              {formatDateTime(sub.submittedAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              tone={
                                sub.status === "graded"
                                  ? "teal"
                                  : sub.status === "needs_revision"
                                    ? "amber"
                                    : "blue"
                              }
                            >
                              {sub.status === "graded"
                                ? `Graded (${sub.score ?? 0}/${sub.maxPoints ?? 100})`
                                : sub.status === "needs_revision"
                                  ? "Needs Revision"
                                  : "Pending Review"}
                            </Badge>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openGradeModal(sub)}
                            >
                              {sub.status === "graded" ? "Edit Grade" : "Review & Grade"}
                            </Button>
                          </div>
                        </div>

                        {sub.textResponse ? (
                          <p className="rounded-lg border border-border-subtle bg-surface-card p-3 text-xs leading-relaxed text-text-main whitespace-pre-line">
                            {sub.textResponse}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {sub.hasAttachment && sub.attachmentFilename ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                void downloadTeacherSubmissionAttachment(
                                  sub.courseId,
                                  sub.id,
                                  sub.attachmentFilename!,
                                )
                              }
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Download: {sub.attachmentFilename}
                            </Button>
                          ) : (
                            <span className="text-[11px] text-text-secondary">
                              No file attached
                            </span>
                          )}
                          {sub.feedback ? (
                            <span className="text-[11px] text-text-secondary">
                              Feedback: {sub.feedback}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Modal
              open={Boolean(gradingSubmission)}
              onClose={() => setGradingSubmission(null)}
              title={`Grade Submission: ${gradingSubmission?.assignmentTitle ?? "Assignment"}`}
              description={`Reviewing work from ${gradingSubmission?.studentName ?? "student"}.`}
            >
              <div className="space-y-4">
                <Select
                  label="Review Decision"
                  value={gradeStatus}
                  onChange={(e) =>
                    setGradeStatus(
                      e.target.value as Exclude<AssignmentSubmissionStatus, "submitted">,
                    )
                  }
                >
                  <option value="graded">Graded (Mark Complete)</option>
                  <option value="needs_revision">Request Revision</option>
                </Select>

                {gradeStatus === "graded" ? (
                  <Input
                    label={`Score (out of ${gradingSubmission?.maxPoints ?? 100})`}
                    type="number"
                    min={0}
                    max={gradingSubmission?.maxPoints ?? 100}
                    value={gradeScore}
                    onChange={(e) => setGradeScore(e.target.value)}
                  />
                ) : null}

                <Textarea
                  label="Instructor Feedback"
                  rows={4}
                  placeholder="Share constructive notes, strengths, and next steps..."
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                />

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setGradingSubmission(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={gradeBusy}
                    onClick={() => void handleSaveGrade()}
                  >
                    {gradeBusy ? "Saving..." : "Save Grade & Feedback"}
                  </Button>
                </div>
              </div>
            </Modal>
          </div>
        ) : null}

        {activeTab === "students" || activeTab === "analytics" ? (
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-text-main">
                    {activeTab === "students"
                      ? "Enrolled Student Progress & Engagement"
                      : "Course Performance & Completion Analytics"}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Select any course to inspect lesson completion drop-off and quiz mastery rates.
                  </p>
                </div>
                {courses.length > 0 ? (
                  <div className="w-full sm:w-72">
                    <Select
                      label="Inspect Course"
                      value={selectedAnalyticsCourseId}
                      onChange={(e) => setSelectedAnalyticsCourseId(e.target.value)}
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}
              </div>

              {inlineEngagementBusy ? (
                <LoadingState title="Calculating course analytics..." />
              ) : inlineEngagement ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-4">
                      <p className="text-2xl font-extrabold text-text-main">
                        {inlineEngagement.enrolledCount}
                      </p>
                      <p className="text-xs text-text-secondary">Enrolled Learners</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-4">
                      <p className="text-2xl font-extrabold text-teal-700 dark:text-teal-300">
                        {inlineEngagement.completedCount}
                      </p>
                      <p className="text-xs text-text-secondary">Course Completions</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-4">
                      <p className="text-2xl font-extrabold text-brand-primary">
                        {inlineEngagement.averageCompletionPercent}%
                      </p>
                      <p className="text-xs text-text-secondary">Average Completion</p>
                    </div>
                  </div>

                  {inlineEngagement.lessonCompletionBreakdown.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                        Lesson Completion Breakdown
                      </h3>
                      <div className="space-y-1.5 text-xs">
                        {inlineEngagement.lessonCompletionBreakdown.map((item) => (
                          <div
                            key={item.lessonId}
                            className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                          >
                            <span className="truncate font-medium text-text-main">
                              {item.title}
                            </span>
                            <strong className="text-text-secondary">
                              {item.completedCount} learners completed
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {inlineEngagement.quizPassRates.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                        Quiz Pass Rates
                      </h3>
                      <div className="space-y-1.5 text-xs">
                        {inlineEngagement.quizPassRates.map((q) => (
                          <div
                            key={q.lessonId}
                            className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
                          >
                            <span className="font-medium text-text-main">{q.title}</span>
                            <strong className="text-teal-700 dark:text-teal-300">
                              {q.passRatePercent}% ({q.passedAttempts}/{q.totalAttempts} passed)
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-text-secondary">
                  Create a course to inspect live student completion and assessment performance.
                </p>
              )}
            </CardContent>
          </Card>
        ) : null}

        <Modal
          open={Boolean(attendanceModalTitle)}
          onClose={() => setAttendanceModalTitle(null)}
          title={`Attendance · ${attendanceModalTitle ?? ""}`}
        >
          {attendanceRoster.length === 0 ? (
            <p className="text-sm text-text-secondary">No learners have registered yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {attendanceRoster.map((row) => (
                <li
                  key={row.userId}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-bg px-3 py-2"
                >
                  <span className="font-semibold text-text-main">{row.fullName}</span>
                  <Badge tone={row.status === "attended" ? "teal" : "neutral"}>{row.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      </Container>

      <Modal
        open={Boolean(engagement || engagementError || engagementLoading)}
        onClose={() => {
          setEngagement(null);
          setEngagementError(null);
        }}
        title={engagement ? `Engagement · ${engagement.courseTitle}` : "Course Engagement"}
      >
        {engagementLoading ? (
          <LoadingState title="Loading course engagement metrics..." />
        ) : engagementError ? (
          <p className="text-sm text-red-600 dark:text-red-400">{engagementError}</p>
        ) : engagement ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
              <div className="rounded-xl bg-surface-bg p-3">
                <p className="text-xl font-bold text-text-main">{engagement.enrolledCount}</p>
                <p className="text-xs text-text-secondary">Enrolled</p>
              </div>
              <div className="rounded-xl bg-surface-bg p-3">
                <p className="text-xl font-bold text-text-main">{engagement.completedCount}</p>
                <p className="text-xs text-text-secondary">Completed</p>
              </div>
              <div className="rounded-xl bg-surface-bg p-3">
                <p className="text-xl font-bold text-text-main">
                  {engagement.averageCompletionPercent}%
                </p>
                <p className="text-xs text-text-secondary">Avg Progress</p>
              </div>
            </div>

            {engagement.lessonCompletionBreakdown.length > 0 ? (
              <div>
                <h3 className="text-xs font-bold uppercase text-text-secondary">
                  Lesson Completions
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {engagement.lessonCompletionBreakdown.map((l) => (
                    <li
                      key={l.lessonId}
                      className="flex justify-between rounded-lg bg-surface-bg px-3 py-2"
                    >
                      <span className="truncate">{l.title}</span>
                      <strong>{l.completedCount} completed</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {engagement.quizPassRates.length > 0 ? (
              <div>
                <h3 className="text-xs font-bold uppercase text-text-secondary">Quiz Pass Rates</h3>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {engagement.quizPassRates.map((q) => (
                    <li
                      key={q.lessonId}
                      className="flex justify-between rounded-lg bg-surface-bg px-3 py-2"
                    >
                      <span>{q.title}</span>
                      <strong>
                        {q.passRatePercent}% ({q.passedAttempts}/{q.totalAttempts})
                      </strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
