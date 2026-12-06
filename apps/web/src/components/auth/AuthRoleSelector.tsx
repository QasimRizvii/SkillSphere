import { BookOpen, CheckCircle2, GraduationCap, Shield } from "lucide-react";
import { cn } from "@/utils/cn";

export type AuthIntentRole = "student" | "teacher";

interface AuthRoleSelectorProps {
  value: AuthIntentRole;
  onChange: (role: AuthIntentRole) => void;
  mode: "login" | "register";
}

export function AuthRoleSelector({ value, onChange, mode }: AuthRoleSelectorProps) {
  return (
    <div className="space-y-3" role="radiogroup" aria-label="Choose your SkillSphere workspace">
      <button
        type="button"
        role="radio"
        aria-checked={value === "student"}
        onClick={() => onChange("student")}
        className={cn(
          "flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
          value === "student"
            ? "border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/15"
            : "border-border-subtle bg-surface-card hover:border-brand-primary/40",
        )}
      >
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            value === "student"
              ? "bg-brand-primary text-white"
              : "bg-surface-bg text-brand-primary",
          )}
        >
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-text-main">Continue as a Student</span>
            {value === "student" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            For learners who want to enroll in courses, track progress, use AI study tools, and earn
            verified certificates.
          </p>
        </div>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={value === "teacher"}
        onClick={() => onChange("teacher")}
        className={cn(
          "flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
          value === "teacher"
            ? "border-brand-secondary bg-brand-secondary/5 ring-2 ring-brand-secondary/15"
            : "border-border-subtle bg-surface-card hover:border-brand-secondary/40",
        )}
      >
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            value === "teacher"
              ? "bg-brand-secondary text-white"
              : "bg-surface-bg text-brand-secondary",
          )}
        >
          <GraduationCap className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-text-main">Continue as a Teacher</span>
            {value === "teacher" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-secondary" aria-hidden="true" />
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            For educators who want to teach, build structured courses, upload video/PDF materials,
            and manage students.
          </p>
        </div>
      </button>

      <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-surface-bg px-3.5 py-2.5 text-[11px] leading-relaxed text-text-secondary">
        <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
        <span>
          {value === "teacher"
            ? mode === "register"
              ? "Teacher onboarding begins with a verified learner account. After signup, complete the Teacher Application for Owner/Admin credential approval."
              : "Approved teachers go straight to Teacher Studio. Accounts without teacher approval are directed to the Teacher Application portal."
            : "Role privileges are verified strictly on the server. Approved teachers and administrators retain full role access regardless of selection."}
        </span>
      </div>
    </div>
  );
}
