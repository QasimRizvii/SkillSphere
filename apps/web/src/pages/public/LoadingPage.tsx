import { Loader2 } from "lucide-react";

export function LoadingPage() {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-8 w-8 animate-spin text-brand-primary" aria-hidden="true" />
      <p className="text-sm font-medium text-text-secondary">Loading SkillSphere AI…</p>
    </div>
  );
}
