import { useState } from "react";
import { BookOpen, CheckCircle2, MailWarning, Shield, UserCheck } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { resendVerificationEmail } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

export function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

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

  return (
    <>
      <PageMeta
        title="Account Dashboard"
        description="Manage your SkillSphere AI account capabilities, verification status, and profile."
      />

      <section className="border-b border-border-subtle bg-surface-card py-12">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Authenticated Account"
            eyebrowTone="violet"
            title={`Welcome, ${user.fullName}`}
            description="Your unified SkillSphere AI account is active. Manage your profile, sessions, and security settings below."
            action={
              <LinkButton to="/profile" variant="primary" size="sm">
                Manage Profile & Security
              </LinkButton>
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
                      "Verify your email address to unlock protected account actions in upcoming milestones."}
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
                  Enables course discovery, enrollments, progress tracking, and AI study roadmaps in
                  M3+.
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
