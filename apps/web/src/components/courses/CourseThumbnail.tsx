import { useId } from "react";
import type { DemoCourse } from "@/types/app";
import { cn } from "@/utils/cn";

const THEME_PALETTES: Record<
  DemoCourse["thumbnailTheme"],
  { start: string; end: string; accent: string }
> = {
  violet: { start: "#5422A8", end: "#7138C8", accent: "#14B8A6" },
  blue: { start: "#2563EB", end: "#0EA5E9", accent: "#7138C8" },
  teal: { start: "#0D9488", end: "#2563EB", accent: "#A855F7" },
  indigo: { start: "#4F46E5", end: "#5422A8", accent: "#14B8A6" },
};

interface CourseThumbnailProps {
  title: string;
  categoryName: string;
  theme: DemoCourse["thumbnailTheme"];
  className?: string;
}

export function CourseThumbnail({ title, categoryName, theme, className }: CourseThumbnailProps) {
  const palette = THEME_PALETTES[theme];
  const uniqueId = useId();
  const gradientId = `course-grad-${uniqueId}`;

  return (
    <div
      className={cn(
        "relative aspect-[16/9] w-full overflow-hidden rounded-t-2xl border-b border-border-subtle",
        className,
      )}
    >
      <svg
        viewBox="0 0 640 360"
        className="h-full w-full object-cover"
        role="img"
        aria-label={`${title} course artwork`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.start} />
            <stop offset="100%" stopColor={palette.end} />
          </linearGradient>
        </defs>
        <rect width="640" height="360" fill={`url(#${gradientId})`} />
        <circle cx="545" cy="70" r="115" fill="#FFFFFF" fillOpacity="0.1" />
        <circle cx="110" cy="310" r="95" fill={palette.accent} fillOpacity="0.22" />
        <rect x="36" y="36" width="196" height="32" rx="16" fill="#FFFFFF" fillOpacity="0.18" />
        <text
          x="52"
          y="57"
          fill="#FFFFFF"
          fontSize="14"
          fontWeight="600"
          fontFamily="Inter, system-ui, sans-serif"
        >
          {categoryName}
        </text>
        <rect x="36" y="256" width="240" height="12" rx="6" fill="#FFFFFF" fillOpacity="0.35" />
        <rect x="36" y="280" width="160" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.22" />
        <rect x="520" y="248" width="84" height="60" rx="14" fill="#FFFFFF" fillOpacity="0.14" />
        <path d="M552 264L578 278L552 292V264Z" fill="#FFFFFF" fillOpacity="0.9" />
      </svg>
    </div>
  );
}
