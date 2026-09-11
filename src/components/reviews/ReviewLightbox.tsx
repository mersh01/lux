"use client";

import { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Rating } from "@/components/ui/Primitives";
import { formatRelativeTime } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { ReviewPhoto } from "@/lib/types";

export function ReviewLightbox({
  photos,
  index,
  onClose,
  onIndex,
}: {
  photos: ReviewPhoto[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const { t } = useApp();
  const photo = photos[index];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex(Math.min(photos.length - 1, index + 1));
      if (event.key === "ArrowLeft") onIndex(Math.max(0, index - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onClose, onIndex, photos.length]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("reviews.gallery")}
      onClick={onClose}
    >
      <button
        type="button"
        className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        aria-label={t("ui.close")}
      >
        <X size={18} />
      </button>
      {photos.length > 1 ? (
        <>
          <button
            type="button"
            className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white disabled:opacity-30"
            disabled={index === 0}
            onClick={(event) => {
              event.stopPropagation();
              onIndex(index - 1);
            }}
            aria-label={t("reviews.prev")}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white disabled:opacity-30"
            disabled={index === photos.length - 1}
            onClick={(event) => {
              event.stopPropagation();
              onIndex(index + 1);
            }}
            aria-label={t("reviews.next")}
          >
            <ChevronRight />
          </button>
        </>
      ) : null}
      <div className="w-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
        <img src={photo.src} alt={t("reviews.photos")} className="max-h-[70vh] w-full rounded-lg object-contain" />
        <div className="mt-3 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{photo.userName}</p>
            <p className="text-sm text-white/70">{t("reviews.of", { current: index + 1, total: photos.length })}</p>
          </div>
          {photo.rating > 0 || photo.createdAt ? (
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-white/80">
              {photo.rating > 0 ? <Rating value={photo.rating} compact /> : null}
              {photo.createdAt ? <span>{formatRelativeTime(photo.createdAt)}</span> : null}
            </div>
          ) : null}
          {photo.comment ? <p className="mt-2 text-sm leading-relaxed text-white/90">{photo.comment}</p> : null}
        </div>
      </div>
    </div>
  );
}
