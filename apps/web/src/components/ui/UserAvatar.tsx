import { useEffect, useState } from "react";
import { cn } from "@/utils/cn";
import { resolveMediaSrc } from "@/utils/courseFormat";

function getUserInitials(fullName: string | undefined): string {
  if (!fullName) return "SS";
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return "SS";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? first;
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

interface UserAvatarProps {
  src?: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  sm: "h-7 w-7 text-xs",
  md: "h-9 w-9 text-xs",
  lg: "h-16 w-16 text-lg",
};

/**
 * Renders an uploaded/external user avatar using the resolved API origin,
 * falling back to clean initials if absent or if the image fails to load.
 */
export function UserAvatar({ src, name, size = "md", className }: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaSrc(src ?? null);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (resolved && !failed) {
    return (
      <img
        src={resolved}
        alt={name}
        onError={() => setFailed(true)}
        className={cn(
          "shrink-0 rounded-full object-cover ring-1 ring-border-subtle",
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-primary/15 font-bold text-brand-primary",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {getUserInitials(name)}
    </span>
  );
}
