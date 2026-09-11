"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Fields";
import { Rating } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { fileToReviewImage, MAX_REVIEW_IMAGES } from "@/lib/reviewImages";
import { useApp } from "@/lib/store";
import type { Hotel, HotelReview } from "@/lib/types";

export function ReviewPhotos({
  images,
  onOpen,
}: {
  images: string[];
  onOpen?: (src: string) => void;
}) {
  if (!images.length) return null;
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {images.map((src) => (
        <button
          key={src.slice(0, 48)}
          type="button"
          className="overflow-hidden rounded-md border border-line"
          onClick={() => onOpen?.(src)}
        >
          <img src={src} alt="" className="h-28 w-full object-cover" />
        </button>
      ))}
    </div>
  );
}

export function ReviewCard({
  review,
  onOpenPhoto,
}: {
  review: HotelReview;
  onOpenPhoto?: (src: string) => void;
}) {
  const { t, locale } = useApp();
  const dateLocale = locale === "am" ? "am-ET" : locale === "om" ? "om-ET" : "en-US";
  const hotelName = pickLocalized(locale, review.hotelName ?? "", review.hotelNameAm, review.hotelNameOm);

  return (
    <article className="rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          {review.hotelId && hotelName ? (
            <Link href={`/customer/restaurants/${review.hotelId}`} className="font-semibold hover:underline">
              {hotelName}
            </Link>
          ) : null}
          <p className={`text-sm ${hotelName ? "text-muted" : "font-semibold"}`}>
            {review.mine ? t("reviews.your") : review.userName}
          </p>
        </div>
        <p className="text-xs text-muted">
          {new Date(review.createdAt).toLocaleDateString(dateLocale, { year: "numeric", month: "short", day: "numeric" })}
        </p>
      </div>
      <div className="mt-1">
        <Rating value={review.rating} compact />
      </div>
      {review.comment ? <p className="mt-2 text-sm leading-relaxed">{review.comment}</p> : null}
      <ReviewPhotos images={review.images ?? []} onOpen={onOpenPhoto} />
    </article>
  );
}

export function ReviewComposer({
  hotelId,
  initialRating = 0,
  initialComment = "",
  initialImages = [],
  mode = "full",
  onSaved,
  onCancel,
}: {
  hotelId: string;
  initialRating?: number;
  initialComment?: string;
  initialImages?: string[];
  mode?: "rate" | "comment" | "full";
  onSaved?: (next: Hotel) => void;
  onCancel?: () => void;
}) {
  const { t, coords } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment);
  const [images, setImages] = useState<string[]>(initialImages);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imageKey = initialImages.join("\n");
  useEffect(() => {
    setRating(initialRating);
    setComment(initialComment);
    setImages(imageKey ? imageKey.split("\n") : []);
  }, [initialRating, initialComment, imageKey]);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const next = [...images];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_REVIEW_IMAGES) break;
      try {
        next.push(await fileToReviewImage(file));
      } catch {
        setError(t("reviews.photoFail"));
      }
    }
    setImages(next.slice(0, MAX_REVIEW_IMAGES));
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit(nextRating = rating) {
    setError(null);
    if (!nextRating) {
      setError(t("reviews.needRating"));
      return;
    }
    if (mode !== "rate" && !comment.trim()) {
      setError(t("reviews.needComment"));
      return;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        hotelId,
        rating: nextRating,
        lat: coords?.lat,
        lng: coords?.lng,
      };
      if (mode !== "rate") {
        payload.comment = comment.trim();
        payload.images = images;
      }
      const next = await api<Hotel>("/api/reviews", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      onSaved?.(next);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed";
      setError(isMsgKey(message) ? t(message) : t("reviews.postFail"));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "rate") {
    return (
      <div>
        <Rating
          value={rating || initialRating}
          myRating={rating || undefined}
          onRate={(value) => {
            setRating(value);
            void submit(value);
          }}
        />
        {error ? <p className="mt-2 text-xs text-badge">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className={onCancel ? "" : "rounded-lg border border-line bg-surface p-4"}>
      {onCancel ? null : (
        <p className="mb-2 text-sm font-medium">{t(mode === "comment" ? "reviews.writeComment" : "reviews.write")}</p>
      )}
      {mode === "full" || !initialRating ? (
        <div>
          <p className="mb-2 text-sm font-medium">{t("reviews.ratePrompt")}</p>
          <Rating value={rating} myRating={rating || undefined} onRate={setRating} />
        </div>
      ) : null}
      <div className="mt-3">
        <TextAreaField
          label={t("reviews.comment")}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder={t("reviews.placeholder")}
        />
      </div>
      <div className="mt-3">
        <p className="text-sm font-medium">{t("reviews.photos")}</p>
        <p className="mt-1 text-xs text-muted">{t("reviews.photoHint")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {images.map((src, index) => (
            <div key={`${index}-${src.slice(0, 24)}`} className="relative">
              <img src={src} alt="" className="h-20 w-20 rounded-md object-cover" />
              <button
                type="button"
                className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-header text-header-ink"
                onClick={() => setImages((current) => current.filter((_, item) => item !== index))}
                aria-label={t("reviews.removePhoto")}
              >
                <X size={12} />
              </button>
            </div>
          ))}
          {images.length < MAX_REVIEW_IMAGES ? (
            <button
              type="button"
              className="grid h-20 w-20 place-items-center rounded-md border border-dashed border-line text-muted"
              onClick={() => fileRef.current?.click()}
            >
              <span className="grid place-items-center gap-1 text-xs font-medium">
                <ImagePlus size={18} />
                {t("reviews.addPhoto")}
              </span>
            </button>
          ) : null}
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
      {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {onCancel ? (
          <Button variant="secondary" disabled={busy} onClick={onCancel}>
            {t("reviews.cancel")}
          </Button>
        ) : null}
        <Button disabled={busy} onClick={() => void submit()}>
          {t("reviews.submit")}
        </Button>
      </div>
    </div>
  );
}

export function ReviewSection({
  reviews,
}: {
  reviews: HotelReview[];
}) {
  const { t } = useApp();
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);

  return (
    <section id="reviews" className="mt-4">
      <div className="grid gap-3">
        {reviews.length === 0 ? (
          <p className="text-sm text-muted">{t("reviews.empty")}</p>
        ) : (
          reviews.map((review) => <ReviewCard key={review.id} review={review} onOpenPhoto={setOpenPhoto} />)
        )}
      </div>
      {openPhoto ? (
        <button type="button" className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4" onClick={() => setOpenPhoto(null)}>
          <img src={openPhoto} alt="" className="max-h-[85vh] max-w-full rounded-lg object-contain" />
        </button>
      ) : null}
    </section>
  );
}
