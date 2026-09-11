"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { useApp } from "@/lib/store";

function fillForStar(star: number, average: number) {
  const amount = average - (star - 1);
  if (amount >= 1) return 1;
  if (amount <= 0) return 0;
  return amount;
}

function AverageStar({ fill, size }: { fill: number; size: number }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <Star
        size={size}
        className="absolute inset-0 text-[#5c5854]"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      />
      {fill > 0 ? (
        <span className="absolute inset-y-0 left-0 overflow-hidden text-star" style={{ width: `${fill * 100}%` }}>
          <Star size={size} fill="currentColor" stroke="currentColor" strokeWidth={2} />
        </span>
      ) : null}
    </span>
  );
}

export function StarRating({
  value,
  reviews,
  myRating,
  onRate,
  compact = false,
}: {
  value: number;
  reviews?: number;
  myRating?: number;
  onRate?: (rating: number) => void;
  compact?: boolean;
}) {
  const { t } = useApp();
  const [hover, setHover] = useState(0);
  const average = Number.isFinite(value) ? value : 0;
  const selected = myRating || (onRate ? average : 0);
  const shown = onRate ? hover || selected : average;

  if (compact && !onRate) {
    return (
      <span className="pointer-events-none inline-flex items-center gap-1 text-sm text-ink">
        <AverageStar fill={average > 0 ? 1 : 0} size={14} />
        {average > 0 ? average.toFixed(1) : "—"}
      </span>
    );
  }

  return (
    <div
      className={`flex items-center gap-2 text-sm text-muted ${onRate ? "" : "pointer-events-none"}`}
      onClick={onRate ? (event) => event.stopPropagation() : undefined}
      onKeyDown={onRate ? (event) => event.stopPropagation() : undefined}
    >
      <span
        className="inline-flex items-center"
        role={onRate ? "radiogroup" : "img"}
        aria-label={onRate ? t("reviews.ratePrompt") : `${average.toFixed(1)} out of 5`}
        onMouseLeave={() => setHover(0)}
      >
        {Array.from({ length: 5 }, (_, index) => {
          const star = index + 1;
          const fill = fillForStar(star, shown);
          if (!onRate) {
            return (
              <span key={star} className="px-0.5">
                <AverageStar fill={fill} size={18} />
              </span>
            );
          }
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-label={t("reviews.starN", { n: star })}
              aria-checked={selected === star}
              className="px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-header"
              onMouseEnter={() => setHover(star)}
              onFocus={() => setHover(star)}
              onBlur={() => setHover(0)}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onRate(star);
              }}
            >
              <AverageStar fill={fill} size={20} />
            </button>
          );
        })}
      </span>
      <span>
        {shown ? shown.toFixed(1) : ""}
        {reviews != null ? ` (${t("reviews.count", { n: reviews })})` : ""}
      </span>
    </div>
  );
}
