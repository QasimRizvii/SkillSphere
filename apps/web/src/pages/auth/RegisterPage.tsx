import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { registerSchema, type RegisterInput } from "@skillsphere/validation";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { SkillSphereSymbol } from "@/components/brand/SkillSphereLogo";
import { PageMeta } from "@/components/common/PageMeta";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/FormControls";
import { ApiClientError } from "@/services/apiClient";
import { registerUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      const payload = await registerUser(parsed.data);
      setSession({ accessToken: payload.accessToken, user: payload.user });
      navigate("/dashboard", { replace: true });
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
        description="Create your SkillSphere account to start learning and unlock future platform capabilities."
      />
      <Container className="flex min-h-[75vh] max-w-md flex-col justify-center py-12">
        <Card className="p-6 sm:p-8">
          <CardContent className="p-0">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-border-subtle bg-surface-bg p-1.5">
                <SkillSphereSymbol variant="light" size={36} alt="SkillSphere brand mark" />
              </div>
              <h1 className="text-2xl font-bold text-text-main">Create your account</h1>
              <p className="mt-1 text-sm text-text-secondary">
                Start as a learner; apply from your verified account anytime to teach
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

              <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {isSubmitting ? "Creating account…" : "Create Account"}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-text-secondary">
              Already have an account?{" "}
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
