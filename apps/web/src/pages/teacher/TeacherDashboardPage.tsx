import { useEffect, useState } from "react";
import type {
  CourseStatus,
  CourseSummaryDto,
  TeacherCourseEngagementDto,
  TeacherProfileDto,
} from "@skillsphere/shared-types";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Plus,
  Sparkles,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { formatCoursePrice, formatDuration } from "@/utils/courseFormat";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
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
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getMyTeacherProfile(), listTeacherCourses()])
      .then(([profileRes, coursesRes]) => {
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
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!user) return null;

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title="Teacher Dashboard"
        description="Your verified SkillSphere AI educator workspace and course authoring studio."
      />
      <Container>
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
                  Draft, structure curricula, and submit courses for SkillSphere AI moderation.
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
            <CardContent>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                <CalendarClock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-text-main">Live Cohorts & Sessions</h3>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Schedule interactive office hours and live mentoring cohorts in upcoming milestone
                M7.
              </p>
              <div className="mt-3">
                <Badge tone="neutral">Planned (M7)</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-text-main">Dual Account Active</h3>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Learner capability remains enabled ({user.capabilities.learner ? "Active" : "Off"})
                alongside Teacher capability ({user.capabilities.teacher ? "Active" : "Off"}).
              </p>
              <div className="mt-3">
                <Badge tone="teal">Learner + Teacher</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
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
