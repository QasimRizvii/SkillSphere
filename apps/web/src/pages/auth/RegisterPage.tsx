import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { registerSchema, type RegisterInput } from "@skillsphere/validation";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { AuthRoleSelector, type AuthIntentRole } from "@/components/auth/AuthRoleSelector";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { registerUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);

  const initialRole: AuthIntentRole =
    searchParams.get("role") === "teacher" ? "teacher" : "student";
  const [selectedRole, setSelectedRole] = useState<AuthIntentRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setSelectedRole(searchParams.get("role") === "teacher" ? "teacher" : "student");
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({
    defaultValues: { fullName: "", email: "", password: "" },
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof RegisterInput | undefined;
        if (field) {
          setError(field, { type: "manual", message: issue.message });
        }
      }
      return;
    }

    setIsSubmitting(true);
    try {
      // Backend always registers accounts as standard learners; selecting Teacher only routes to the application step.
      const payload = await registerUser(parsed.data);
      const nextRoute = selectedRole === "teacher" ? "/teach/apply" : "/dashboard";
      setSession({
        accessToken: payload.accessToken,
        user: payload.user,
        postAuthRedirect: nextRoute,
      });
      navigate(nextRoute, { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : "Unable to register account. Please try again.";
      setServerError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Create Account"
        description="Create your SkillSphere account to learn skills or apply as an educator."
      />
      <Container className="flex min-h-[78vh] max-w-5xl flex-col justify-center py-10 sm:py-14">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Badge tone="violet">Join SkillSphere</Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-text-main">
              Create your account
            </h1>
            <p className="text-sm leading-relaxed text-text-secondary">
              Choose your starting focus. Every account opens securely as a learner and can apply
              anytime for educator verification.
            </p>
            <AuthRoleSelector value={selectedRole} onChange={setSelectedRole} mode="register" />
          </div>

          <Card className="p-6 sm:p-8 lg:col-span-7">
            <CardContent className="p-0">
              <div className="mb-6 flex items-center gap-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-text-main">
                    {selectedRole === "teacher"
                      ? "Register & Continue to Teacher Application"
                      : "Register as a Student"}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    {selectedRole === "teacher"
                      ? "Creates your verified account base before educator credential review."
                      : "Instant access to free courses, progress tracking, and AI study guidance."}
                  </p>
                </div>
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
                  label="Full name"
                  autoComplete="name"
                  required
                  placeholder="Amina Rahman"
                  error={errors.fullName?.message}
                  {...register("fullName")}
                />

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
                    autoComplete="new-password"
                    required
                    placeholder="Create a strong password"
                    hint="Minimum 8 characters including uppercase, lowercase, number, and symbol."
                    error={errors.password?.message}
                    className="pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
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

                <p className="text-[11px] leading-relaxed text-text-secondary">
                  By creating an account you agree to our{" "}
                  <Link to="/terms" className="font-medium text-brand-primary hover:underline">
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link to="/privacy" className="font-medium text-brand-primary hover:underline">
                    Privacy Policy
                  </Link>
                  . New accounts receive a verification link to unlock educator applications.
                </p>

                <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {isSubmitting ? "Creating account…" : "Create Account"}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-text-secondary">
                Already have an account?{" "}
                <Link
                  to={`/login?role=${selectedRole}`}
                  className="font-semibold text-brand-primary hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </Container>
    </>
  );
}
