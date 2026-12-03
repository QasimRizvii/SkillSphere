import { Info } from "lucide-react";

interface DemoNoticeBannerProps {
  message?: string;
}

export function DemoNoticeBanner({
  message = "Demo Preview (M1): Catalog items, categories, and pricing shown below use curated sample data. Enrollment, authentication, and live AI workflows launch in upcoming milestones.",
}: DemoNoticeBannerProps) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-brand-secondary/20 bg-brand-secondary/5 px-4 py-3 text-xs leading-relaxed text-text-secondary sm:items-center sm:text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-secondary sm:mt-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
