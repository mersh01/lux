"use client";

import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-ink hover:bg-primary-hover disabled:opacity-50",
  secondary:
    "bg-surface text-ink border border-line hover:border-primary/50 hover:bg-primary-soft disabled:opacity-50",
  ghost: "bg-transparent text-ink hover:bg-surface-muted disabled:opacity-50",
  danger: "bg-badge text-white hover:opacity-90 disabled:opacity-50",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm rounded-md",
  md: "min-h-11 h-11 px-4 text-sm rounded-md",
  lg: "min-h-12 h-12 px-5 text-base rounded-md",
};

export function Button({
  children,
  className = "",
  variant = "primary",
  size = "md",
  icon: Icon,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-semibold tracking-tight transition-colors duration-180 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {Icon ? <Icon size={18} strokeWidth={1.75} /> : null}
      {children}
    </button>
  );
}
