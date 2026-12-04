import faviconBadge from "@/assets/brand/favicon.svg";
import logoIcon from "@/assets/brand/logo-icon.svg";
import { BRAND } from "@/constants/brand";
import { cn } from "@/utils/cn";

type SymbolVariant = "light" | "badge";

interface SkillSphereSymbolProps {
  variant?: SymbolVariant;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Renders the single official SkillSphere brand symbol (graduation cap,
 * stylized S ribbon, orbital ring, and star accent) without distortion.
 */
export function SkillSphereSymbol({
  variant = "light",
  size = 36,
  className,
  alt = "SkillSphere logo",
}: SkillSphereSymbolProps) {
  const src = variant === "badge" ? faviconBadge : logoIcon;

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn("shrink-0 select-none object-contain", className)}
    />
  );
}

interface SkillSphereLogoProps {
  theme?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: { icon: 28, wordmark: "text-base", tagline: "text-[10px]" },
  md: { icon: 34, wordmark: "text-[17px]", tagline: "text-[10px]" },
  lg: { icon: 42, wordmark: "text-xl", tagline: "text-[11px]" },
} as const;

/**
 * Horizontal SkillSphere brand lockup for navbars, footers, certificates, and drawers.
 */
export function SkillSphereLogo({
  theme = "light",
  size = "md",
  showTagline = false,
  className,
}: SkillSphereLogoProps) {
  const dims = SIZE_CONFIG[size];

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <SkillSphereSymbol
        variant={theme === "dark" ? "badge" : "light"}
        size={dims.icon}
        className={theme === "dark" ? "rounded-lg" : undefined}
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-extrabold tracking-tight",
            dims.wordmark,
            theme === "dark" ? "text-white" : "text-[#0F172A]",
          )}
        >
          Skill
          <span
            className={
              theme === "dark"
                ? "text-[#60A5FA]"
                : "bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] bg-clip-text text-transparent"
            }
          >
            Sphere
          </span>
        </span>
        {showTagline ? (
          <span
            className={cn(
              "mt-1 font-medium tracking-wider uppercase",
              dims.tagline,
              theme === "dark" ? "text-slate-400" : "text-text-secondary",
            )}
          >
            {BRAND.tagline}
          </span>
        ) : null}
      </span>
    </span>
  );
}
