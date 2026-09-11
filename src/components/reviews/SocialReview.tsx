"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ImagePlus, MessageCircle, MoreHorizontal } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Rating } from "@/components/ui/Primitives";
import { ReviewComposer } from "@/components/reviews/ReviewSection";
import { pickLocalized } from "@/lib/i18n";
import { formatRelativeTime } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { Hotel, HotelReview } from "@/lib/types";

export function SocialReviewPost({
  review,
  cover,
  onOpenPhoto,
  onComment,
  onAddPhoto,
  onReport,
  onDelete,
}: {
  review: HotelReview;
  cover?: string;
  onOpenPhoto?: (src: string) => void;
  onComment?: () => void;
  onAddPhoto?: () => void;
  onReport?: () => void;
  onDelete?: () => void;
}) {
  const { t, locale } = useApp();
  const hotelName = pickLocalized(locale, review.hotelName ?? "", review.hotelNameAm, review.hotelNameOm);
  const hero = review.images?.[0] || cover || review.hotelImage || "";
  const extras = (review.images ?? []).filter((src) => src !== hero);
  const restaurantHref = review.hotelId ? `/customer/restaurants/${review.hotelId}?tab=reviews` : "";

  return (
    <article className="border-b border-line bg-surface">
      {hero ? (
        <button type="button" className="block w-full" onClick={() => onOpenPhoto?.(hero)}>
          <img src={hero} alt={hotelName || t("reviews.photos")} className="aspect-[16/10] w-full object-cover" />
        </button>
      ) : (
        <div className="grid aspect-[16/10] w-full place-items-center bg-surface-muted text-sm text-muted">
          {t("hotel.photo")}
        </div>
      )}
      <div className="px-4 py-3">
        <div className="flex items-start gap-3">
          <Avatar name={review.userName} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {review.hotelId && hotelName ? (
                  <Link href={`/customer/restaurants/${review.hotelId}`} className="block truncate font-semibold">
                    {hotelName}
                  </Link>
                ) : null}
                <p className="truncate text-sm text-muted">
                  {review.mine ? t("reviews.your") : review.userName}
                  <span className="text-muted"> · {formatRelativeTime(review.createdAt)}</span>
                </p>
              </div>
              {review.mine && onDelete ? (
                <button type="button" className="text-xs font-medium text-muted hover:text-ink" onClick={onDelete}>
                  {t("reviews.delete")}
                </button>
              ) : onReport && !review.mine ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
                  onClick={onReport}
                  aria-label={t("reviews.report")}
                >
                  <MoreHorizontal size={14} />
                </button>
              ) : null}
            </div>
            <div className="mt-1">
              <Rating value={review.rating} compact />
            </div>
          </div>
        </div>
        {review.comment ? <p className="mt-3 text-sm leading-relaxed">{review.comment}</p> : null}
        {extras.length ? (
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {extras.map((src) => (
              <button
                key={src.slice(0, 32)}
                type="button"
                className="shrink-0 overflow-hidden rounded-md border border-line"
                onClick={() => onOpenPhoto?.(src)}
              >
                <img src={src} alt={t("reviews.photos")} className="h-16 w-16 object-cover" />
              </button>
            ))}
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-2">
          {onComment ? (
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-ink"
              onClick={onComment}
            >
              <MessageCircle size={18} />
              {t("reviews.commentAction")}
            </button>
          ) : restaurantHref ? (
            <Link
              href={restaurantHref}
              className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-ink"
            >
              <MessageCircle size={18} />
              {t("reviews.commentAction")}
            </Link>
          ) : null}
          {onAddPhoto ? (
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-ink"
              onClick={onAddPhoto}
            >
              <ImagePlus size={18} />
              {t("reviews.addPhoto")}
            </button>
          ) : restaurantHref ? (
            <Link
              href={restaurantHref}
              className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-ink"
            >
              <ImagePlus size={18} />
              {t("reviews.addPhoto")}
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function SocialComposer({
  hotel,
  canReview,
  canEdit,
  needOrder,
  mine,
  onHotel,
  onSaved,
  startOpen = false,
  startPhoto = false,
}: {
  hotel: Hotel;
  canReview?: boolean;
  canEdit?: boolean;
  needOrder?: boolean;
  mine?: HotelReview | null;
  onHotel: (next: Hotel) => void;
  onSaved?: () => Promise<void> | void;
  startOpen?: boolean;
  startPhoto?: boolean;
}) {
  const { t, user } = useApp();
  const [open, setOpen] = useState(startOpen);
  const [wantPhoto, setWantPhoto] = useState(startPhoto);

  useEffect(() => {
    if (startOpen) setOpen(true);
    if (startPhoto) setWantPhoto(true);
  }, [startOpen, startPhoto]);

  if (!canReview && !canEdit) {
    return needOrder ? <p className="px-4 text-sm text-muted">{t("reviews.needOrderBody")}</p> : null;
  }

  if (!open) {
    return (
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar name={user?.name} />
        <button
          type="button"
          className="min-w-0 flex-1 rounded-full bg-surface-muted px-4 py-2.5 text-left text-sm text-muted"
          onClick={() => setOpen(true)}
        >
          {t("reviews.placeholder")}
        </button>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-ink"
          aria-label={t("reviews.addPhoto")}
          onClick={() => {
            setWantPhoto(true);
            setOpen(true);
          }}
        >
          <ImagePlus size={20} />
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 py-3">
      <ReviewComposer
        hotelId={hotel.id}
        mode="full"
        initialRating={hotel.myRating ?? mine?.rating ?? 0}
        initialComment={hotel.myComment ?? mine?.comment ?? ""}
        initialImages={hotel.myImages ?? mine?.images ?? []}
        autoPhoto={wantPhoto}
        onCancel={canEdit || mine ? () => setOpen(false) : undefined}
        onSaved={async (next) => {
          onHotel(next);
          setOpen(false);
          setWantPhoto(false);
          await onSaved?.();
        }}
      />
    </div>
  );
}
