import { Info } from "lucide-react";

interface DemoNoticeBannerProps {
  message?: string;
}

export function DemoNoticeBanner({
  message = "Sample Catalog Preview: Curated course previews below illustrate lesson outlines. Open Course Discovery to browse live published courses, enroll, and start learning.",
}: DemoNoticeBannerProps) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-surface-card px-4 py-3 text-xs leading-relaxed text-text-secondary shadow-xs sm:items-center sm:text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-secondary sm:mt-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
