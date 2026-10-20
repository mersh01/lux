"use client";

import { Heart } from "lucide-react";

export function HeartButton({
  liked,
  count,
  onClick,
  className = "",
  label,
  disabled = false,
}: {
  liked?: boolean;
  count?: number;
  onClick: () => void;
  className?: string;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disabled) return;
        onClick();
      }}
      aria-pressed={liked}
      aria-label={label ?? (liked ? "Unlike" : "Like")}
      className={`flex flex-col items-center gap-0.5 ${
        disabled ? "cursor-not-allowed text-muted opacity-45" : liked ? "text-badge" : "text-ink"
      } ${className}`}
    >
      <Heart size={20} fill={liked ? "currentColor" : "none"} strokeWidth={2} />
      {count != null ? <span className="text-xs font-semibold">{count}</span> : null}
    </button>
  );
}
