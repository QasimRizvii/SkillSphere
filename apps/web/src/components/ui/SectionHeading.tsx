import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/utils/cn";

interface SectionHeadingProps {
  eyebrow?: string;
  eyebrowTone?: "violet" | "blue" | "teal" | "neutral";
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: ReactNode;
  as?: "h1" | "h2";
  className?: string;
}

export function SectionHeading({
  eyebrow,
  eyebrowTone = "violet",
  title,
  description,
  align = "left",
  action,
  as = "h2",
  className,
}: SectionHeadingProps) {
  const HeadingTag = as;

  return (
    <div
      className={cn(
        "flex flex-col gap-4",
        align === "center"
          ? "mx-auto max-w-3xl items-center text-center"
          : "sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "flex flex-col items-center")}>
        {eyebrow ? (
          <Badge tone={eyebrowTone} className="mb-3">
            {eyebrow}
          </Badge>
        ) : null}
        <HeadingTag
          className={cn(
            "font-bold tracking-tight text-text-main",
            as === "h1"
              ? "text-3xl leading-[1.15] sm:text-4xl lg:text-[2.75rem]"
              : "text-2xl leading-[1.2] sm:text-3xl",
          )}
        >
          {title}
        </HeadingTag>
        {description ? (
          <p className="mt-3 text-base leading-relaxed text-text-secondary sm:text-[17px]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
