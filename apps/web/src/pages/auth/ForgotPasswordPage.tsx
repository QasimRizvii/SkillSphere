import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@skillsphere/validation";
import { KeyRound, MailCheck } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { requestPasswordReset } from "@/services/authService";

export function ForgotPasswordPage() {
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setServerError(null);
    const parsed = forgotPasswordSchema.safeParse(values);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue) {
        setError("email", { type: "manual", message: issue.message });
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const message = await requestPasswordReset(parsed.data);
      setConfirmationMessage(message);
    } catch (error) {
      setServerError(
        error instanceof ApiClientError ? error.message : "Unable to process request.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Forgot Password"
        description="Request a password reset link for your SkillSphere AI account."
      />
      <Container className="flex min-h-[70vh] max-w-md flex-col justify-center py-12">
        <Card className="p-6 sm:p-8">
          <CardContent className="p-0">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-text-main">Reset your password</h1>
              <p className="mt-1 text-sm text-text-secondary">
                Enter your email address to receive reset instructions
              </p>
            </div>

            {serverError ? (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {serverError}
              </div>
            ) : null}

            {confirmationMessage ? (
              <div
                role="status"
                className="space-y-4 rounded-xl border border-brand-accent/30 bg-brand-accent/10 p-4 text-sm text-text-main"
              >
                <div className="flex items-start gap-2.5">
                  <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
                  <p>{confirmationMessage}</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <Link to="/reset-password" className="text-brand-primary hover:underline">
                    Already have a reset token?
                  </Link>
                  <Link to="/login" className="text-text-secondary hover:underline">
                    Back to Sign In
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <Input
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  error={errors.email?.message}
                  {...register("email")}
                />
                <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Sending request…" : "Send Reset Instructions"}
                </Button>
              </form>
            )}

            <p className="mt-6 text-center text-sm text-text-secondary">
              Remembered your password?{" "}
              <Link to="/login" className="font-semibold text-brand-primary hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </Container>
    </>
  );
}
