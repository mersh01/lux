"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, MessageCircle, MoreHorizontal, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Rating } from "@/components/ui/Primitives";
import { ReviewComposer } from "@/components/reviews/ReviewSection";
import { ReviewLightbox } from "@/components/reviews/ReviewLightbox";
import { api } from "@/lib/api";
import { fileToReviewImage } from "@/lib/reviewImages";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { formatRelativeTime } from "@/lib/format";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, HotelReview, ReviewPhoto } from "@/lib/types";

export function uniquePhotos(...groups: Array<Array<string | undefined> | undefined>) {
  const seen = new Set<string>();
  const photos: string[] = [];
  for (const group of groups) {
    for (const src of group ?? []) {
      if (!src || seen.has(src)) continue;
      seen.add(src);
      photos.push(src);
    }
  }
  return photos;
}

export function HotelSocialPost({
  name,
  image,
  rating,
  reviews,
  preview,
  onComment,
  onPhotos,
}: {
  name: string;
  image?: string;
  rating: number;
  reviews: number;
  preview?: HotelReview[];
  onComment: () => void;
  onPhotos: (start?: string) => void;
}) {
  const { t } = useApp();
  return (
    <article className="border-b border-line bg-surface">
      {image ? (
        <button type="button" className="block w-full" onClick={() => onPhotos(image)}>
          <img src={image} alt={name} className="aspect-[16/10] w-full object-cover" />
        </button>
      ) : (
        <div className="grid aspect-[16/10] w-full place-items-center bg-surface-muted text-sm text-muted">
          {t("hotel.photo")}
        </div>
      )}
      <div className="px-4 py-3">
        <h2 className="text-lg font-semibold tracking-tight">{name}</h2>
        <div className="mt-1">
          <Rating value={rating} reviews={reviews} compact />
        </div>
        {preview?.length ? (
          <div className="mt-3 space-y-2">
            {preview.slice(0, 2).map((review) => (
              <p key={review.id} className="line-clamp-2 text-sm">
                <span className="font-semibold">{review.mine ? t("reviews.your") : review.userName}</span>
                {review.comment ? <span className="text-ink"> {review.comment}</span> : null}
              </p>
            ))}
            {reviews > 2 ? (
              <button type="button" className="text-sm font-medium text-muted" onClick={onComment}>
                {t("reviews.viewAllComments")}
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-2">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-ink"
            onClick={onComment}
          >
            <MessageCircle size={18} />
            {t("reviews.commentAction")}
            {reviews ? <span>{reviews}</span> : null}
          </button>
          <button
            type="button"
            className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium text-muted hover:bg-surface-muted hover:text-ink"
            onClick={() => onPhotos()}
          >
            <ImagePlus size={18} />
            {t("reviews.photos")}
          </button>
        </div>
      </div>
    </article>
  );
}

export function CommentRow({
  review,
  onOpenPhoto,
  onReport,
  onDelete,
  moderate,
}: {
  review: HotelReview;
  onOpenPhoto?: (src: string) => void;
  onReport?: () => void;
  onDelete?: () => void;
  moderate?: boolean;
}) {
  const { t } = useApp();
  const canRemove = Boolean(onDelete && (review.mine || moderate));
  return (
    <article className="flex items-start gap-3 px-4 py-3">
      <Avatar name={review.userName} />
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl bg-surface-muted px-3 py-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold">{review.mine ? t("reviews.your") : review.userName}</p>
            {canRemove ? (
              <button type="button" className="text-xs font-medium text-muted hover:text-ink" onClick={onDelete}>
                {t("reviews.delete")}
              </button>
            ) : onReport && !review.mine ? (
              <button
                type="button"
                className="text-muted hover:text-ink"
                onClick={onReport}
                aria-label={t("reviews.report")}
              >
                <MoreHorizontal size={14} />
              </button>
            ) : null}
          </div>
          <div className="mt-0.5">
            <Rating value={review.rating} compact />
          </div>
          {review.comment ? <p className="mt-1 text-sm leading-relaxed">{review.comment}</p> : null}
        </div>
        <p className="mt-1 px-1 text-xs text-muted">{formatRelativeTime(review.createdAt)}</p>
        {review.images?.length ? (
          <div className="mt-2 flex gap-2 overflow-x-auto">
            {review.images.map((src) => (
              <button
                key={src.slice(0, 32)}
                type="button"
                className="shrink-0 overflow-hidden rounded-md border border-line"
                onClick={() => onOpenPhoto?.(src)}
              >
                <img src={src} alt={t("reviews.photos")} className="h-14 w-14 object-cover" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function CommentSheet({
  open,
  title,
  reviews,
  hotel,
  canReview,
  canEdit,
  needOrder,
  mine,
  onClose,
  onHotel,
  onSaved,
  onReport,
  onDelete,
  onOpenPhoto,
  moderate,
}: {
  open: boolean;
  title: string;
  reviews: HotelReview[];
  hotel: Hotel;
  canReview?: boolean;
  canEdit?: boolean;
  needOrder?: boolean;
  mine?: HotelReview | null;
  onClose: () => void;
  onHotel: (next: Hotel) => void;
  onSaved?: () => Promise<void> | void;
  onReport?: (id: string) => void;
  onDelete?: (id: string) => void;
  onOpenPhoto?: (src: string) => void;
  moderate?: boolean;
}) {
  const { t } = useApp();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 grid place-items-end bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[85dvh] w-full flex-col rounded-t-lg bg-bg shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className="grid h-9 w-9 place-items-center" onClick={onClose} aria-label={t("ui.close")}>
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {reviews.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">{canReview ? t("reviews.emptyFirst") : t("reviews.emptyTitle")}</p>
          ) : (
            reviews.map((review) => (
              <CommentRow
                key={review.id}
                review={review}
                onOpenPhoto={onOpenPhoto}
                onReport={review.mine ? undefined : () => onReport?.(review.id)}
                onDelete={onDelete && (review.mine || moderate) ? () => onDelete(review.id) : undefined}
                moderate={moderate}
              />
            ))
          )}
        </div>
        <div className="border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
          <SocialComposer
            hotel={hotel}
            canReview={canReview}
            canEdit={canEdit}
            needOrder={needOrder}
            mine={mine}
            onHotel={onHotel}
            onSaved={onSaved}
          />
        </div>
      </div>
    </div>
  );
}

export function PhotoGalleryModal({
  open,
  title,
  photos,
  hotelId,
  startSrc,
  onClose,
  onHotel,
}: {
  open: boolean;
  title: string;
  photos: string[];
  hotelId?: string;
  startSrc?: string;
  onClose: () => void;
  onHotel?: (images: string[]) => void;
}) {
  const { t, coords } = useApp();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const album = useMemo<ReviewPhoto[]>(
    () =>
      photos.map((src) => ({
        src,
        reviewId: src.slice(0, 24),
        userName: title,
        createdAt: "",
        comment: "",
        rating: 0,
      })),
    [photos, title],
  );

  useEffect(() => {
    if (!open) {
      setIndex(null);
      return;
    }
    if (!startSrc) return;
    const start = photos.indexOf(startSrc);
    setIndex(start >= 0 ? start : 0);
  }, [open, startSrc, photos]);

  async function addFiles(files: FileList | null) {
    if (!files?.length || !hotelId || !onHotel) return;
    setBusy(true);
    try {
      let next = photos;
      for (const file of Array.from(files)) {
        const image = await fileToReviewImage(file);
        const result = await api<{ images: string[] }>(`/api/hotels/${hotelId}/gallery`, {
          method: "POST",
          body: JSON.stringify({ image, lat: coords?.lat, lng: coords?.lng }),
        });
        next = result.images;
      }
      onHotel(next);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      toast(isMsgKey(message) ? t(message) : t("reviews.photoFail"));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 grid place-items-end bg-black/50 sm:place-items-center sm:p-4" onClick={onClose}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-lg bg-bg shadow-card sm:rounded-lg"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-base font-semibold">{title}</h2>
            <div className="flex items-center gap-1">
              {hotelId && onHotel ? (
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex items-center gap-1 px-2 text-sm font-semibold text-primary disabled:opacity-50"
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus size={16} />
                  {t("reviews.addPhoto")}
                </button>
              ) : null}
              <button type="button" className="grid h-9 w-9 place-items-center" onClick={onClose} aria-label={t("ui.close")}>
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {photos.length === 0 ? (
              <p className="text-sm text-muted">{t("reviews.galleryEmpty")}</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((src, photoIndex) => (
                  <button
                    key={`${src.slice(0, 24)}-${photoIndex}`}
                    type="button"
                    className="overflow-hidden rounded-md border border-line"
                    onClick={() => setIndex(photoIndex)}
                  >
                    <img src={src} alt="" className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => void addFiles(event.target.files)}
          />
        </div>
      </div>
      {index != null && album.length ? (
        <ReviewLightbox photos={album} index={index} onClose={() => setIndex(null)} onIndex={setIndex} />
      ) : null}
    </>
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

  if (!user) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-sm text-muted">{t("reviews.signInToWrite")}</p>
        <Link
          href={`/?next=${encodeURIComponent(`/customer/restaurants/${hotel.id}?rate=1`)}`}
          className="shrink-0 rounded-md bg-header px-3 py-2 text-xs font-semibold text-header-ink"
        >
          {t("auth.signIn")}
        </Link>
      </div>
    );
  }

  if (!canReview && !canEdit) {
    return needOrder ? <p className="px-4 py-3 text-sm text-muted">{t("reviews.needOrderBody")}</p> : null;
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
        onCancel={() => {
          setOpen(false);
          setWantPhoto(false);
        }}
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

export function SocialReviewPost({
  review,
  commentCount = 1,
  cover,
  onOpenPhoto,
  onComment,
  onPhotos,
}: {
  review: HotelReview;
  commentCount?: number;
  cover?: string;
  onOpenPhoto?: (src: string) => void;
  onComment?: () => void;
  onPhotos?: (start?: string) => void;
}) {
  const { locale } = useApp();
  const hotelName = pickLocalized(locale, review.hotelName ?? "", review.hotelNameAm, review.hotelNameOm);
  return (
    <HotelSocialPost
      name={hotelName}
      image={cover || review.hotelImage || review.images?.[0]}
      rating={review.rating}
      reviews={commentCount}
      preview={[review]}
      onComment={onComment ?? (() => undefined)}
      onPhotos={(start) => {
        if (start && onOpenPhoto) onOpenPhoto(start);
        else onPhotos?.(start);
      }}
    />
  );
}
