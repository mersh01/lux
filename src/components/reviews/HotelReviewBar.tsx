"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, MessageCircle, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Rating } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { isMsgKey } from "@/lib/i18n";
import { fileToReviewImage, MAX_REVIEW_IMAGES } from "@/lib/reviewImages";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, HotelReview } from "@/lib/types";

type Panel = "comment" | "photo" | null;

export function HotelReviewBar({
  hotel,
  onHotel,
}: {
  hotel: Hotel;
  onHotel: (next: Hotel) => void;
}) {
  const { t, coords } = useApp();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [rating, setRating] = useState(hotel.myRating ?? 0);
  const [comment, setComment] = useState(hotel.myComment ?? "");
  const [images, setImages] = useState<string[]>(hotel.myImages ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const geo = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const { data: reviews, reload } = useQuery<HotelReview[]>(`/api/reviews?hotelId=${hotel.id}${geo}`);
  const list = reviews ?? [];
  const withComments = list.filter((row) => row.comment.trim());
  const guestPhotos = list.flatMap((row) =>
    (row.images ?? []).map((src) => ({ src, userName: row.userName, mine: row.mine })),
  );

  useEffect(() => {
    setRating(hotel.myRating ?? 0);
    setComment(hotel.myComment ?? "");
    setImages(hotel.myImages ?? []);
  }, [hotel.id, hotel.myRating, hotel.myComment, hotel.myImages]);

  function toggle(next: Panel) {
    setPanel((current) => (current === next ? null : next));
    setError(null);
  }

  async function save(
    next: { rating?: number; comment?: string; images?: string[] },
    opts?: { requireComment?: boolean },
  ) {
    const nextRating = next.rating ?? rating;
    const nextComment = next.comment ?? comment;
    const nextImages = next.images ?? images;
    setError(null);
    if (!nextRating) {
      setError(t("reviews.needRating"));
      return false;
    }
    if (opts?.requireComment && !nextComment.trim()) {
      setError(t("reviews.needComment"));
      return false;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        hotelId: hotel.id,
        rating: nextRating,
        lat: coords?.lat,
        lng: coords?.lng,
      };
      if (opts?.requireComment || nextComment.trim()) {
        payload.comment = nextComment.trim();
      }
      if (next.images || nextImages.length) {
        payload.images = nextImages;
      }
      const updated = await api<Hotel>("/api/reviews", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setRating(nextRating);
      setComment(nextComment);
      setImages(nextImages);
      onHotel(updated);
      await reload();
      toast(t("rate.saved"));
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(isMsgKey(message) ? t(message) : t("reviews.postFail"));
      return false;
    } finally {
      setBusy(false);
    }
  }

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

  return (
    <div id="write-review" className="mt-3 scroll-mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => toggle("comment")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium ${
            panel === "comment" ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-muted hover:text-ink"
          }`}
          aria-expanded={panel === "comment"}
        >
          <MessageCircle size={16} strokeWidth={1.75} />
          {t("reviews.commentAction")}
          {withComments.length ? <span className="text-xs">{withComments.length}</span> : null}
        </button>
        <button
          type="button"
          onClick={() => toggle("photo")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium ${
            panel === "photo" ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-muted hover:text-ink"
          }`}
          aria-expanded={panel === "photo"}
        >
          <ImagePlus size={16} strokeWidth={1.75} />
          {t("reviews.photos")}
          {guestPhotos.length || images.length ? (
            <span className="text-xs">{guestPhotos.length || images.length}</span>
          ) : null}
        </button>
        <div className="min-w-0 flex-1">
          <Rating
            value={hotel.rating}
            reviews={hotel.reviews}
            myRating={rating || undefined}
            onRate={(value) => {
              void save({ rating: value });
            }}
          />
        </div>
      </div>

      {panel === "comment" ? (
        <div className="mt-3 rounded-md border border-line bg-surface p-3">
          <label className="block text-sm font-medium">
            {t("reviews.comment")}
            <textarea
              className="mt-1.5 h-24 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-muted focus:border-primary"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder={t("reviews.placeholder")}
            />
          </label>
          {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
          <Button
            className="mt-3 w-full"
            disabled={busy}
            onClick={() =>
              void save({ comment }, { requireComment: true }).then((ok) => {
                if (ok) setPanel(null);
              })
            }
          >
            {t("reviews.submit")}
          </Button>
          <div className="mt-4 max-h-64 space-y-3 overflow-y-auto border-t border-line pt-3">
            {withComments.length === 0 ? (
              <p className="text-sm text-muted">{t("reviews.empty")}</p>
            ) : (
              withComments.map((review) => (
                <article key={review.id} className="flex items-start gap-2">
                  <Avatar name={review.userName} />
                  <div className="min-w-0 flex-1 rounded-2xl bg-surface-muted px-3 py-2">
                    <p className="text-sm font-semibold">{review.mine ? t("reviews.your") : review.userName}</p>
                    <div className="mt-0.5">
                      <Rating value={review.rating} compact />
                    </div>
                    <p className="mt-1 text-sm leading-relaxed">{review.comment}</p>
                    <p className="mt-1 text-xs text-muted">{formatRelativeTime(review.createdAt)}</p>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      ) : null}

      {panel === "photo" ? (
        <div className="mt-3 rounded-md border border-line bg-surface p-3">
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
          {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
          <Button
            className="mt-3 w-full"
            disabled={busy || !images.length}
            onClick={() =>
              void save({ images }).then((ok) => {
                if (ok) setPanel(null);
              })
            }
          >
            {t("reviews.submit")}
          </Button>
          {guestPhotos.length ? (
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-2 text-sm font-medium">{t("reviews.guestPhotos")}</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {guestPhotos.map((photo, index) => (
                  <img
                    key={`${photo.src.slice(0, 24)}-${index}`}
                    src={photo.src}
                    alt={photo.userName}
                    className="aspect-square w-full rounded-md object-cover"
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">{t("reviews.galleryEmpty")}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
