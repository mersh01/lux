"use client";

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
  const average = Number.isFinite(value) ? value : 0;

  if (compact && !onRate) {
    return (
      <span className="inline-flex items-center gap-1 text-sm text-ink">
        <AverageStar fill={average > 0 ? 1 : 0} size={14} />
        {average.toFixed(1)}
      </span>
    );
  }

  return (
    <div
      className="flex items-center gap-2 text-sm text-muted"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <span className="inline-flex items-center" role="img" aria-label={`${average.toFixed(1)} out of 5`}>
        {Array.from({ length: 5 }, (_, index) => {
          const star = index + 1;
          const fill = fillForStar(star, average);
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
              aria-label={`${star} star`}
              aria-pressed={myRating === star}
              className="px-0.5"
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
        {average.toFixed(1)}
        {reviews != null ? ` (${t("reviews.count", { n: reviews })})` : ""}
      </span>
    </div>
  );
}
