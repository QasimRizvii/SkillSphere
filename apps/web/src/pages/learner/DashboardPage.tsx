import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { CertificateDto, EnrollmentDto } from "@skillsphere/shared-types";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  MailWarning,
  PlayCircle,
  Shield,
  UserCheck,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { resendVerificationEmail } from "@/services/authService";
import {
  downloadCertificatePdf,
  listMyCertificates,
  listMyEnrollments,
} from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";
import { formatDateOnly } from "@/utils/dateTime";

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

  useEffect(() => {
    let active = true;
    if (!user) return;
    Promise.allSettled([listMyEnrollments(), listMyCertificates()]).then(([enrRes, certRes]) => {
      if (!active) return;
      if (enrRes.status === "fulfilled") {
        setEnrollments(enrRes.value);
      }
      if (certRes.status === "fulfilled") {
        setCertificates(certRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return null;
  }

  const handleResendVerification = async () => {
    setIsResending(true);
    try {
      const msg = await resendVerificationEmail({ email: user.email });
      setResendStatus(msg);
    } finally {
      setIsResending(false);
    }
  };

  const inProgress = enrollments.filter((e) => e.status === "active");
  const completed = enrollments.filter((e) => e.status === "completed");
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
              className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <MailWarning
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-sm font-bold text-amber-900">Email verification pending</h2>
                  <p className="mt-0.5 text-xs text-amber-800">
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

          {continueEnrollment ? (
            <Card className="border-brand-primary/30 bg-surface-card">
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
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
                <LinkButton
                  to={`/learn/${continueEnrollment.courseSlug ?? continueEnrollment.courseId}`}
                  variant="primary"
                  size="sm"
                >
                  <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  Resume Course
                </LinkButton>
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

              {activeTab === "in_progress" ? (
                inProgress.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-sm font-medium text-text-main">
                      No courses currently in progress
                    </p>
                    <p className="mt-1 text-xs text-text-secondary">
                      Enroll in a free published course to start tracking lessons and quizzes.
                    </p>
                    <div className="mt-4">
                      <LinkButton to="/courses?price=free" variant="outline" size="sm">
                        Explore Free Courses
                      </LinkButton>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {inProgress.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-text-main">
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
                    ))}
                  </div>
                )
              ) : null}

              {activeTab === "completed" ? (
                completed.length === 0 ? (
                  <p className="py-4 text-center text-sm text-text-secondary">
                    Completed courses will appear here once you finish 100% of lessons and quizzes.
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {completed.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                      >
                        <div>
                          <p className="text-sm font-bold text-text-main">
                            {item.courseTitle ?? item.courseId}
                          </p>
                          <p className="mt-1 text-xs text-teal-700">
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
                                onClick={() => void downloadCertificatePdf(item.certificateNumber!)}
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                PDF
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

              {activeTab === "certificates" ? (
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
                        className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-teal-600" aria-hidden="true" />
                            <p className="text-sm font-bold text-text-main">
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
                              onClick={() => void downloadCertificatePdf(cert.certificateNumber)}
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Download PDF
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
                    <LinkButton to="/admin/teacher-applications" variant="ghost" size="sm">
                      Admin Review Queue
                    </LinkButton>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                  <Shield className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-bold text-text-main">Account & Security</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone={user.isEmailVerified ? "teal" : "amber"}>
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    {user.isEmailVerified ? "Email Verified" : "Unverified"}
                  </Badge>
                  <Badge tone="neutral">Admin Role: {user.adminRole}</Badge>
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
