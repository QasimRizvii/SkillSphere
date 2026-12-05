import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginSchema, type LoginInput } from "@skillsphere/validation";
import { Eye, EyeOff, LogIn, ShieldCheck } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { loginUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

interface LocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((state) => state.setSession);

  const [showPassword, setShowPassword] = useState(false);
  const [mfaChallengeEmail, setMfaChallengeEmail] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({
    defaultValues: { email: "", password: "" },
  });

  const redirectTarget = (location.state as LocationState | null)?.from?.pathname || "/dashboard";

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    const candidate: LoginInput = mfaChallengeEmail
      ? { ...values, totpCode: totpCode.trim() }
      : values;
    const parsed = loginSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof LoginInput | undefined;
        if (field && field !== "totpCode") {
          setError(field, { type: "manual", message: issue.message });
        }
      }
      if (mfaChallengeEmail && parsed.error.issues[0]?.message) {
        setServerError(parsed.error.issues[0].message);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = await loginUser(parsed.data);
      if ("mfaRequired" in payload && payload.mfaRequired) {
        setMfaChallengeEmail(payload.email);
        setTotpCode("");
        return;
      }
      setSession({ accessToken: payload.accessToken, user: payload.user });
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : "Unable to sign in. Please try again.";
      setServerError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Sign In"
        description="Sign in to your SkillSphere learner or educator account."
      />
      <Container className="flex min-h-[75vh] max-w-md flex-col justify-center py-12">
        <Card className="p-6 sm:p-8">
          <CardContent className="p-0">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-text-main">Welcome back</h1>
              <p className="mt-1 text-sm text-text-secondary">
                Sign in to access your SkillSphere account
              </p>
            </div>

            {serverError ? (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {serverError}
              </div>
            ) : null}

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

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  error={errors.password?.message}
                  className="pr-10"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-[34px] text-text-secondary hover:text-text-main"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-brand-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              {mfaChallengeEmail ? (
                <div className="rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-brand-primary">
                    Two-factor verification required for {mfaChallengeEmail}
                  </p>
                  <Input
                    label="6-Digit Authenticator or Backup Code"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456 or XXXX-XXXX"
                    autoComplete="one-time-code"
                    required
                  />
                </div>
              ) : null}

              <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {isSubmitting ? "Signing in…" : "Sign In"}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-text-secondary">
              New to SkillSphere?{" "}
              <Link to="/register" className="font-semibold text-brand-primary hover:underline">
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </Container>
    </>
  );
}
