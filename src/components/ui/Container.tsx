"use client";

import type { ReactNode } from "react";

type Variant = "card" | "muted" | "panel" | "plain";

const variants: Record<Variant, string> = {
  card: "bg-surface border border-line shadow-card rounded-lg overflow-hidden",
  muted: "bg-surface-muted rounded-lg overflow-hidden",
  panel: "bg-surface border border-line rounded-lg overflow-hidden",
  plain: "",
};

export function Container({
  children,
  className = "",
  padded = true,
  variant = "card",
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  variant?: Variant;
}) {
  return (
    <div className={`${variants[variant]} ${padded ? "p-4 md:p-5" : ""} ${className}`}>{children}</div>
  );
}
