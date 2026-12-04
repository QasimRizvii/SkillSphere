import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "@/utils/cn";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "light" | "outline-light";
type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-primary text-white shadow-[0_1px_2px_rgba(124,58,237,0.35)] hover:bg-brand-primary-hover active:scale-[0.99] focus:ring-brand-primary/30",
  secondary:
    "bg-brand-secondary text-white shadow-[0_1px_2px_rgba(37,99,235,0.28)] hover:bg-blue-700 active:scale-[0.99] focus:ring-brand-secondary/30",
  outline:
    "border border-border-subtle bg-surface-card text-text-main shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:bg-surface-bg focus:ring-brand-primary/20",
  ghost:
    "bg-transparent text-text-secondary hover:bg-surface-muted hover:text-text-main focus:ring-brand-primary/20",
  light:
    "bg-white text-slate-950 shadow-sm hover:bg-slate-100 active:scale-[0.99] focus:ring-white/40",
  "outline-light":
    "border border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/10 active:scale-[0.99] focus:ring-white/30",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3.5 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-5.5 py-3 text-sm sm:text-[15px]",
};

const BASE_BUTTON_CLASSES =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(BASE_BUTTON_CLASSES, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    >
      {children}
    </button>
  );
}

interface LinkButtonProps extends LinkProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link
      className={cn(BASE_BUTTON_CLASSES, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className)}
      {...props}
    >
      {children}
    </Link>
  );
}
