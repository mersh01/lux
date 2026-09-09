"use client";

import { Heart } from "lucide-react";

export function HeartButton({
  liked,
  count,
  onClick,
  className = "",
}: {
  liked?: boolean;
  count?: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      aria-pressed={liked}
      aria-label={liked ? "Unlike" : "Like"}
      className={`flex flex-col items-center gap-0.5 ${liked ? "text-badge" : "text-ink"} ${className}`}
    >
      <Heart size={20} fill={liked ? "currentColor" : "none"} strokeWidth={2} />
      {count != null ? <span className="text-xs font-semibold">{count}</span> : null}
    </button>
  );
}
