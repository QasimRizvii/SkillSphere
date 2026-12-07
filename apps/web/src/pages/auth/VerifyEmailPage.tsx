import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { verifyEmailSchema, type VerifyEmailInput } from "@skillsphere/validation";
import { CheckCircle2, MailCheck } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { verifyEmailToken } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import { resolveRoleHomePath } from "@/utils/courseFormat";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const queryToken = searchParams.get("token") ?? "";
  const setUser = useAuthStore((state) => state.setUser);
  const currentUser = useAuthStore((state) => state.user);

  const [verified, setVerified] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const autoSubmittedTokenRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<VerifyEmailInput>({
    defaultValues: { token: queryToken },
  });

  const submitToken = async (rawToken: string) => {
    setServerError(null);
    const parsed = verifyEmailSchema.safeParse({ token: rawToken });
    if (!parsed.success) {
      setError("token", {
        type: "manual",
        message: parsed.error.issues[0]?.message ?? "Invalid verification token",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const updatedUser = await verifyEmailToken(parsed.data);
      if (currentUser && currentUser.id === updatedUser.id) {
        setUser(updatedUser);
      }
      setVerified(true);
    } catch (error) {
      setServerError(
        error instanceof ApiClientError ? error.message : "Unable to verify email token.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (queryToken.length >= 16 && autoSubmittedTokenRef.current !== queryToken) {
      autoSubmittedTokenRef.current = queryToken;
      void submitToken(queryToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryToken]);

  return (
    <>
      <PageMeta title="Verify Email" description="Verify your SkillSphere account email address." />
      <Container className="flex min-h-[70vh] max-w-md flex-col justify-center py-12">
        <Card className="p-6 sm:p-8">
          <CardContent className="p-0">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                <MailCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-text-main">Email verification</h1>
              <p className="mt-1 text-sm text-text-secondary">
                Confirm ownership of your email address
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

            {verified ? (
              <div role="status" className="space-y-4 text-center">
                <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-accent/15 text-teal-700">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-sm text-text-secondary">
                  Your email address has been verified successfully.
                </p>
                <LinkButton
                  to={currentUser ? resolveRoleHomePath(currentUser) : "/login"}
                  variant="primary"
                  className="w-full"
                >
                  {currentUser ? "Go to Workspace" : "Continue to Sign In"}
                </LinkButton>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit((values) => submitToken(values.token))}
                noValidate
                className="space-y-4"
              >
                <Input
                  label="Verification token"
                  required
                  placeholder="Paste your email verification token"
                  error={errors.token?.message}
                  {...register("token")}
                />
                <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Verifying…" : "Verify Email"}
                </Button>
              </form>
            )}

            <p className="mt-6 text-center text-sm text-text-secondary">
              <Link to="/" className="font-semibold text-brand-primary hover:underline">
                Return home
              </Link>
            </p>
          </CardContent>
        </Card>
      </Container>
    </>
  );
}
