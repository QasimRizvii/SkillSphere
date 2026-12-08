import { useState } from "react";
import { BookOpen, CheckCircle2, MailWarning, Shield, UserCheck } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { StudentLearningWorkspace } from "@/components/learning/StudentLearningWorkspace";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import { resendVerificationEmail } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

export function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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

  if (!user) {
    return null;
  }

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
                <LinkButton to="/my-learning" variant="outline" size="sm">
                  My Learning
                </LinkButton>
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

          {actionError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {actionError}
            </div>
          ) : null}

          <StudentLearningWorkspace />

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
