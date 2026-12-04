import { SkillSphereSymbol } from "@/components/brand/SkillSphereLogo";
import { BRAND } from "@/constants/brand";

export function LoadingPage() {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-[#3B82F6]/20 border-t-[#6366F1]"
        />
        <SkillSphereSymbol variant="light" size={38} alt="SkillSphere loading mark" />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-text-main">Loading {BRAND.name}…</p>
        <p className="mt-0.5 text-xs text-text-secondary">{BRAND.tagline}</p>
      </div>
    </div>
  );
}
