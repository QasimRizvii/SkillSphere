import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { isPrivilegedAdminRole } from "@skillsphere/shared-types";
import { loginSchema, type LoginInput } from "@skillsphere/validation";
import { Eye, EyeOff, LogIn, ShieldCheck } from "lucide-react";
import { AuthRoleSelector, type AuthIntentRole } from "@/components/auth/AuthRoleSelector";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { loginUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

interface LocationState {
  from?: { pathname?: string; search?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);

  const initialRole: AuthIntentRole =
    searchParams.get("role") === "teacher" ? "teacher" : "student";
  const [selectedRole, setSelectedRole] = useState<AuthIntentRole>(initialRole);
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

  const fromLoc = (location.state as LocationState | null)?.from;
  const explicitFrom = fromLoc?.pathname ? `${fromLoc.pathname}${fromLoc.search ?? ""}` : undefined;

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
      // Never grant privileges from role selection; only choose post-login destination based on verified backend user capabilities.
      const nextRoute = explicitFrom
        ? explicitFrom
        : isPrivilegedAdminRole(payload.user.adminRole)
          ? "/admin"
          : payload.user.capabilities.teacher
            ? "/teacher/dashboard"
            : selectedRole === "teacher"
              ? "/teach/apply"
              : "/dashboard";
      setSession({
        accessToken: payload.accessToken,
        user: payload.user,
        postAuthRedirect: nextRoute,
      });
      navigate(nextRoute, { replace: true });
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
        description="Sign in to your SkillSphere student or teacher workspace."
      />
      <Container className="flex min-h-[78vh] max-w-5xl flex-col justify-center py-10 sm:py-14">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <Badge tone="blue">SkillSphere Secure Sign In</Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-text-main">Welcome back</h1>
            <p className="text-sm leading-relaxed text-text-secondary">
              Choose whether you are signing in to learn or to teach, then enter your SkillSphere
              credentials.
            </p>
            <AuthRoleSelector value={selectedRole} onChange={setSelectedRole} mode="login" />
          </div>

          <Card className="p-6 sm:p-8 lg:col-span-7">
            <CardContent className="p-0">
              <div className="mb-6 flex items-center gap-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-text-main">
                    {selectedRole === "teacher" ? "Sign in for Teachers" : "Sign in for Students"}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Protected by encrypted passwords, device sessions, and optional 2FA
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

                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">
                    Destination:{" "}
                    <strong className="text-text-main">
                      {selectedRole === "teacher" ? "Teacher Workspace" : "Student Dashboard"}
                    </strong>
                  </span>
                  <Link
                    to="/forgot-password"
                    className="font-medium text-brand-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                {mfaChallengeEmail ? (
                  <div className="space-y-2 rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3.5">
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
                <Link
                  to={`/register?role=${selectedRole}`}
                  className="font-semibold text-brand-primary hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </Container>
    </>
  );
}
