import { useEffect, useState } from "react";
import type {
  CourseStatus,
  CourseSummaryDto,
  LiveAttendanceDto,
  LiveSessionAccessMode,
  LiveSessionDto,
  TeacherCourseEngagementDto,
  TeacherEarningsSummaryDto,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import {
  Award,
  Banknote,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Plus,
  Users,
  Video,
} from "lucide-react";
import { SkillSphereSymbol } from "@/components/brand/SkillSphereLogo";
import { PageMeta } from "@/components/common/PageMeta";
import { formatCoursePrice, formatDuration } from "@/utils/courseFormat";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import { getTeacherEarnings } from "@/services/billingService";
import {
  createTeacherLiveSession,
  getTeacherLiveAttendance,
  listTeacherLiveSessions,
  updateTeacherLiveSessionStatus,
} from "@/services/communityService";
import { listTeacherCourses } from "@/services/courseService";
import { getTeacherCourseEngagement } from "@/services/learningService";
import { getMyTeacherProfile } from "@/services/teacherService";
import { useAuthStore } from "@/store/authStore";

const COURSE_STATUS_TONE: Record<CourseStatus, "neutral" | "blue" | "teal" | "amber" | "violet"> = {
  draft: "neutral",
  pending_review: "blue",
  published: "teal",
  rejected: "amber",
  suspended: "violet",
};

export function TeacherDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [profile, setProfile] = useState<TeacherProfileDto | null>(null);
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);
  const [engagement, setEngagement] = useState<TeacherCourseEngagementDto | null>(null);
  const [engagementError, setEngagementError] = useState<string | null>(null);
  const [liveSessions, setLiveSessions] = useState<LiveSessionDto[]>([]);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveDescription, setLiveDescription] = useState("");
  const [liveCourseId, setLiveCourseId] = useState("");
  const [liveAccessMode, setLiveAccessMode] = useState<LiveSessionAccessMode>("public_free");
  const [liveMaxSeats, setLiveMaxSeats] = useState("40");
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [attendanceModalTitle, setAttendanceModalTitle] = useState<string | null>(null);
  const [attendanceRoster, setAttendanceRoster] = useState<LiveAttendanceDto[]>([]);
  const [earnings, setEarnings] = useState<TeacherEarningsSummaryDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getMyTeacherProfile(),
      listTeacherCourses(),
      listTeacherLiveSessions(),
      getTeacherEarnings(),
    ])
      .then(([profileRes, coursesRes, liveRes, earningsRes]) => {
        if (!active) return;
        if (profileRes.status === "fulfilled") {
          setProfile(profileRes.value);
        } else {
          setError(
            profileRes.reason instanceof Error
              ? profileRes.reason.message
              : "Could not load your educator profile.",
          );
        }

        if (coursesRes.status === "fulfilled") {
          setCourses(coursesRes.value);
        }
        if (liveRes.status === "fulfilled") {
          setLiveSessions(liveRes.value);
        }
        if (earningsRes.status === "fulfilled") {
          setEarnings(earningsRes.value);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCreateLiveSession = async () => {
    setLiveError(null);
    setLiveNotice(null);
    try {
      const created = await createTeacherLiveSession({
        title: liveTitle.trim(),
        description: liveDescription.trim(),
        courseId: liveCourseId || null,
        scheduledStartAt: new Date(Date.now() + 3_600_000).toISOString(),
        durationMinutes: 60,
        maxSeats: Math.max(1, Number(liveMaxSeats) || 40),
        accessMode: liveCourseId ? liveAccessMode : "public_free",
      });
      setLiveSessions((prev) => [created, ...prev]);
      setLiveTitle("");
      setLiveDescription("");
      setLiveNotice(`Live class "${created.title}" scheduled.`);
    } catch (err) {
      setLiveError(err instanceof ApiClientError ? err.message : "Could not schedule live class.");
    }
  };

  if (!user) return null;

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Teacher Dashboard"
        description="Your verified SkillSphere educator workspace and course authoring studio."
      />
      <Container>
        <div className="mb-3 inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-3 py-1.5">
          <SkillSphereSymbol variant="light" size={22} alt="SkillSphere Educator Studio" />
          <span className="text-xs font-semibold text-text-main">SkillSphere Educator Studio</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow="Educator Studio"
            title={`Welcome, ${profile?.displayName ?? user.fullName}`}
            description="Manage your course drafts, submit syllabi for moderation, and maintain full learner access."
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

        <Card className="mt-6">
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-text-secondary">Loading verified educator profile...</p>
            ) : error ? (
              <p className="text-sm text-red-600">{error}</p>
            ) : profile ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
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
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* My Courses Studio Section */}
        <Card className="mt-6">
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
                  Launch your first draft with structured sections, preview lessons, and clear
                  learning outcomes.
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
                        <h3 className="truncate text-sm font-bold text-text-main">
                          {course.title}
                        </h3>
                        <Badge tone={COURSE_STATUS_TONE[course.status]}>
                          {course.status.replace("_", " ")}
                        </Badge>
                        <Badge tone={course.pricing.isFree ? "teal" : "amber"}>
                          {formatCoursePrice(course)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        {course.categoryName ?? "Uncategorized"} • {course.totalLessons} lessons •{" "}
                        {formatDuration(course.totalDurationMinutes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEngagementError(null);
                          getTeacherCourseEngagement(course.id)
                            .then(setEngagement)
                            .catch((err) =>
                              setEngagementError(
                                err instanceof Error ? err.message : "Could not load analytics.",
                              ),
                            );
                        }}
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
                      <LinkButton
                        to={`/teacher/courses/${course.id}/edit`}
                        variant="outline"
                        size="sm"
                      >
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

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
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
                <p role="status" className="text-xs font-medium text-teal-700">
                  {liveNotice}
                </p>
              ) : null}
              {liveError ? (
                <p role="alert" className="text-xs font-medium text-red-600">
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
                <div className="grid grid-cols-2 gap-2">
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
                  onClick={() => void handleCreateLiveSession()}
                >
                  Schedule Live Session
                </Button>
              </div>

              {liveSessions.length > 0 ? (
                <div className="space-y-2">
                  {liveSessions.slice(0, 4).map((session) => (
                    <div
                      key={session.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-text-main">{session.title}</p>
                        <p className="text-text-secondary">
                          {session.status} • {session.registeredCount}/{session.maxSeats} registered
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {session.status === "scheduled" ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              void updateTeacherLiveSessionStatus(session.id, {
                                status: "live",
                              }).then((updated) =>
                                setLiveSessions((prev) =>
                                  prev.map((s) => (s.id === session.id ? updated : s)),
                                ),
                              );
                            }}
                          >
                            Start Live
                          </Button>
                        ) : null}
                        {session.status === "live" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              void updateTeacherLiveSessionStatus(session.id, {
                                status: "ended",
                              }).then((updated) =>
                                setLiveSessions((prev) =>
                                  prev.map((s) => (s.id === session.id ? updated : s)),
                                ),
                              );
                            }}
                          >
                            End Session
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            void getTeacherLiveAttendance(session.id).then((list) => {
                              setAttendanceRoster(list);
                              setAttendanceModalTitle(session.title);
                            });
                          }}
                        >
                          <Users className="h-3.5 w-3.5" />
                          Attendance
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                  <Banknote className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-text-main">Earnings &amp; Payouts</h3>
                  <p className="text-xs text-text-secondary">
                    80% educator share after {earnings?.commissionPercent ?? 20}% platform fee.
                  </p>
                </div>
              </div>

              {earnings ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                      <p className="text-base font-bold text-text-main">
                        ₹{earnings.totalGrossRevenue}
                      </p>
                      <p className="text-[11px] text-text-secondary">Gross Sales</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                      <p className="text-base font-bold text-text-main">
                        ₹{earnings.totalNetEarnings}
                      </p>
                      <p className="text-[11px] text-text-secondary">Net Earnings</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                      <p className="text-base font-bold text-teal-700">
                        ₹{earnings.availableBalance}
                      </p>
                      <p className="text-[11px] text-text-secondary">Available</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3">
                      <p className="text-base font-bold text-text-main">₹{earnings.totalPaidOut}</p>
                      <p className="text-[11px] text-text-secondary">Paid Out</p>
                    </div>
                  </div>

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
                          <strong className="text-teal-700">
                            {item.currency} {item.netEarnings} net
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
        </div>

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
        open={Boolean(engagement || engagementError)}
        onClose={() => {
          setEngagement(null);
          setEngagementError(null);
        }}
        title={engagement ? `Engagement · ${engagement.courseTitle}` : "Course Engagement"}
      >
        {engagementError ? (
          <p className="text-sm text-red-600">{engagementError}</p>
        ) : engagement ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-3 text-center">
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
