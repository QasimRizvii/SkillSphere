import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { resetPasswordSchema, type ResetPasswordInput } from "@skillsphere/validation";
import { CheckCircle2, KeyRound } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { resetPasswordWithToken } from "@/services/authService";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    defaultValues: { token: initialToken, newPassword: "" },
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    setServerError(null);
    const parsed = resetPasswordSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof ResetPasswordInput | undefined;
        if (field) {
          setError(field, { type: "manual", message: issue.message });
        }
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const msg = await resetPasswordWithToken(parsed.data);
      setSuccessMessage(msg);
    } catch (error) {
      setServerError(error instanceof ApiClientError ? error.message : "Unable to reset password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Set New Password"
        description="Complete password reset with a reset token."
      />
      <Container className="flex min-h-[70vh] max-w-md flex-col justify-center py-12">
        <Card className="p-6 sm:p-8">
          <CardContent className="p-0">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-text-main">Set a new password</h1>
              <p className="mt-1 text-sm text-text-secondary">
                All existing sessions will be signed out when your password resets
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

            {successMessage ? (
              <div role="status" className="space-y-4 text-center">
                <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-sm text-text-secondary">{successMessage}</p>
                <LinkButton to="/login" variant="primary" className="w-full">
                  Sign In Now
                </LinkButton>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                <Input
                  label="Reset token"
                  required
                  placeholder="Paste your password reset token"
                  error={errors.token?.message}
                  {...register("token")}
                />
                <Input
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="Create a strong new password"
                  hint="Minimum 8 characters with uppercase, lowercase, number, and symbol."
                  error={errors.newPassword?.message}
                  {...register("newPassword")}
                />
                <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Updating password…" : "Update Password"}
                </Button>
              </form>
            )}

            <p className="mt-6 text-center text-sm text-text-secondary">
              <Link to="/login" className="font-semibold text-brand-primary hover:underline">
                Back to Sign In
              </Link>
            </p>
          </CardContent>
        </Card>
      </Container>
    </>
  );
}
