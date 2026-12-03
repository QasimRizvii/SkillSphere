import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

type BadgeTone = "violet" | "blue" | "teal" | "neutral" | "amber";

interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  violet: "border-brand-primary/20 bg-brand-primary/10 text-brand-primary",
  blue: "border-brand-secondary/20 bg-brand-secondary/10 text-brand-secondary",
  teal: "border-brand-accent/25 bg-brand-accent/10 text-teal-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  neutral: "border-border-subtle bg-surface-card text-text-secondary",
};

export function Badge({ tone = "neutral", className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
