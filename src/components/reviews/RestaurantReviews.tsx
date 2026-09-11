"use client";

import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip, EmptyState, Rating, Skeleton } from "@/components/ui/Primitives";
import { ReviewComposer } from "@/components/reviews/ReviewSection";
import { ReviewLightbox } from "@/components/reviews/ReviewLightbox";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { isMsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, HotelReview, ReviewHub, ReviewPhoto } from "@/lib/types";

type Filter = "all" | "photos" | "5" | "4" | "3" | "2" | "1";
type Sort = "recent" | "high" | "low";

export function RestaurantReviews({
  hotel,
  onHotel,
  variant = "full",
  onSeeAll,
}: {
  hotel: Hotel;
  onHotel: (next: Hotel) => void;
  variant?: "preview" | "full";
  onSeeAll?: () => void;
}) {
  const { t, coords } = useApp();
  const toast = useToast();
  const previewMode = variant === "preview";
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [limit, setLimit] = useState(previewMode ? 2 : 6);
  const [compose, setCompose] = useState(false);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [gallery, setGallery] = useState<ReviewPhoto[] | null>(null);
  const geo = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const stars = previewMode || filter === "all" || filter === "photos" ? "" : `&stars=${filter}`;
  const photos = !previewMode && filter === "photos" ? "&photos=1" : "";
  const path = `/api/reviews?hotelId=${hotel.id}&hub=1&sort=${previewMode ? "recent" : sort}&limit=${limit}&offset=0${stars}${photos}${geo}`;
  const { data, loading, error, reload } = useQuery<ReviewHub>(path);
  const thumbs = useMemo(() => (data?.gallery ?? []).slice(0, previewMode ? 4 : 6), [data?.gallery, previewMode]);
  const extra = Math.max(0, (data?.summary.photoCount ?? 0) - thumbs.length);

  useEffect(() => {
    if (!compose) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setCompose(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compose]);

  async function removeMine() {
    const mine = data?.mine;
    if (!mine) return;
    if (!window.confirm(t("reviews.deleteConfirm"))) return;
    try {
      const next = await api<Hotel>(`/api/reviews/${mine.id}`, { method: "DELETE" });
      onHotel(next);
      await reload();
    } catch {
      toast(t("reviews.postFail"));
    }
  }

  async function report(id: string) {
    try {
      await api(`/api/reviews/${id}`, { method: "POST", body: JSON.stringify({ action: "report" }) });
      toast(t("reviews.reported"));
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      toast(isMsgKey(message) ? t(message) : t("reviews.postFail"));
    }
  }

  function resetList(next: Partial<{ filter: Filter; sort: Sort }>) {
    if (next.filter) setFilter(next.filter);
    if (next.sort) setSort(next.sort);
    setLimit(6);
  }

  async function openGallery(start: number | string) {
    let photos = gallery ?? data?.gallery ?? [];
    if ((data?.summary.photoCount ?? 0) > photos.length) {
      try {
        const pack = await api<{ gallery: ReviewPhoto[] }>(`/api/reviews?hotelId=${hotel.id}&gallery=1${geo}`);
        photos = pack.gallery;
        setGallery(photos);
      } catch {
        /* keep the preview already on the page */
      }
    }
    const index = typeof start === "number" ? start : photos.findIndex((item) => item.src === start);
    setPhotoIndex(index >= 0 ? index : 0);
  }

  if (error && !data) {
    return (
      <EmptyState
        title={t("reviews.loadFail")}
        body={t("ui.errorBody")}
        action={
          <Button variant="secondary" onClick={() => void reload()}>
            {t("ui.tryAgain")}
          </Button>
        }
      />
    );
  }

  if (loading && !data) {
    return (
      <div className={previewMode ? "mt-5 space-y-3" : "mt-5 space-y-4"}>
        <Skeleton className={previewMode ? "h-16" : "h-24"} />
        <div className="flex gap-2 overflow-hidden">
          <Skeleton className="h-24 w-24 shrink-0" />
          <Skeleton className="h-24 w-24 shrink-0" />
          <Skeleton className="h-24 w-24 shrink-0" />
        </div>
        {previewMode ? <Skeleton className="h-20" /> : (
          <>
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </>
        )}
      </div>
    );
  }

  const hub = data;
  const reviews = hub?.reviews ?? [];
  const summary = hub?.summary ?? { rating: hotel.rating, count: hotel.reviews, buckets: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, photoCount: 0 };
  const maxBucket = Math.max(1, ...Object.values(summary.buckets));

  const writeButton = hub?.canReview ? (
    <Button onClick={() => setCompose(true)}>{t("reviews.write")}</Button>
  ) : hub?.canEdit ? (
    <Button variant="secondary" onClick={() => setCompose(true)}>
      {t("reviews.edit")}
    </Button>
  ) : null;

  const galleryStrip = thumbs.length === 0 ? (
    <div className="mt-3">
      <p className="text-sm font-medium">{t("reviews.galleryEmpty")}</p>
      <p className="mt-1 text-sm text-muted">{t("reviews.galleryShare")}</p>
    </div>
  ) : (
    <div className={`no-scrollbar mt-3 gap-2 ${previewMode ? "flex overflow-x-auto sm:grid sm:grid-cols-4" : "flex overflow-x-auto sm:grid sm:grid-cols-6"}`}>
      {thumbs.map((photo, index) => (
        <button
          key={`${photo.reviewId}-${index}`}
          type="button"
          className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md border border-line sm:aspect-square sm:h-auto sm:w-auto"
          onClick={() => void openGallery(index === thumbs.length - 1 && extra > 0 ? 0 : index)}
        >
          <img src={photo.src} alt={t("reviews.photos")} className="h-full w-full object-cover" />
          {index === thumbs.length - 1 && extra > 0 ? (
            <span className="absolute inset-0 grid place-items-center bg-black/55 text-sm font-semibold text-white">
              +{extra}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );

  const composer = compose ? (
    <div
      className="fixed inset-0 z-40 grid place-items-end bg-black/50 p-0 sm:place-items-center sm:p-4"
      onClick={() => setCompose(false)}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-lg bg-bg p-4 sm:rounded-lg"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={hub?.canEdit ? t("reviews.edit") : t("reviews.write")}
      >
        <h2 className="mb-1 text-lg font-semibold">{hub?.canEdit ? t("reviews.edit") : t("reviews.write")}</h2>
        <p className="mb-3 text-sm text-muted">{t("reviews.howWas")}</p>
        <ReviewComposer
          hotelId={hotel.id}
          mode="full"
          initialRating={hotel.myRating ?? hub?.mine?.rating ?? 0}
          initialComment={hotel.myComment ?? hub?.mine?.comment ?? ""}
          initialImages={hotel.myImages ?? hub?.mine?.images ?? []}
          onCancel={() => setCompose(false)}
          onSaved={async (next) => {
            onHotel(next);
            setCompose(false);
            await reload();
          }}
        />
      </div>
    </div>
  ) : null;

  const lightbox =
    photoIndex != null && (gallery ?? hub?.gallery ?? []).length ? (
      <ReviewLightbox
        photos={gallery ?? hub?.gallery ?? []}
        index={photoIndex}
        onClose={() => setPhotoIndex(null)}
        onIndex={setPhotoIndex}
      />
    ) : null;

  if (previewMode) {
    return (
      <section className="mt-5 rounded-lg border border-line bg-surface p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{t("reviews.andGallery")}</h2>
            <p className="mt-1 text-sm text-muted">{t("reviews.community")}</p>
          </div>
          {writeButton}
        </div>
        <div className="mt-3">
          <Rating value={summary.rating} />
          <p className="mt-1 text-sm text-muted">{t("reviews.basedOn", { n: summary.count })}</p>
        </div>
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">{t("reviews.customerPhotos")}</h3>
            <p className="text-xs text-muted">{t("reviews.photoCount", { n: summary.photoCount })}</p>
          </div>
          {galleryStrip}
        </div>
        {hub?.mine ? (
          <article className="mt-4 rounded-md bg-bg p-3">
            <p className="text-sm font-semibold">{t("reviews.your")}</p>
            <div className="mt-1">
              <Rating value={hub.mine.rating} />
            </div>
            {hub.mine.comment ? <p className="mt-2 line-clamp-2 text-sm leading-relaxed">{hub.mine.comment}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setCompose(true)}>
                {t("reviews.edit")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void removeMine()}>
                {t("reviews.delete")}
              </Button>
            </div>
          </article>
        ) : null}
        <h3 className="mt-4 text-sm font-semibold">{t("reviews.recent")}</h3>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{hub?.canReview ? t("reviews.emptyFirst") : t("reviews.emptyTitle")}</p>
        ) : (
          <div className="mt-2 grid gap-2">
            {reviews.map((review) => (
              <ReviewItem key={review.id} review={review} compact onOpen={(src) => void openGallery(src)} onReport={() => void report(review.id)} onDelete={review.mine ? () => void removeMine() : undefined} />
            ))}
          </div>
        )}
        {onSeeAll ? (
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" onClick={onSeeAll}>
              {t("reviews.seeAll")}
            </Button>
          </div>
        ) : null}
        {composer}
        {lightbox}
      </section>
    );
  }

  return (
    <section className="mt-2">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{t("reviews.andGallery")}</h2>
          <p className="mt-1 text-sm text-muted">{t("reviews.community")}</p>
        </div>
        {writeButton}
      </div>

      <div className="mt-5 rounded-lg border border-line bg-surface p-4 md:grid md:grid-cols-[160px_1fr] md:gap-6">
        <div className="text-center md:text-left">
          <p className="text-4xl font-semibold tracking-tight">{summary.rating.toFixed(1)}</p>
          <div className="mt-1 flex justify-center md:justify-start">
            <Rating value={summary.rating} />
          </div>
          <p className="mt-1 text-sm text-muted">{t("reviews.basedOn", { n: summary.count })}</p>
        </div>
        <div className="mt-4 space-y-1.5 md:mt-0">
          {([5, 4, 3, 2, 1] as const).map((star) => (
            <button
              key={star}
              type="button"
              className="flex w-full items-center gap-2 text-left text-xs text-muted"
              onClick={() => resetList({ filter: String(star) as Filter })}
            >
              <span className="w-6">{star}★</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                <span className="block h-full rounded-full bg-star" style={{ width: `${(summary.buckets[star] / maxBucket) * 100}%` }} />
              </span>
              <span className="w-8 text-right">{summary.buckets[star]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-semibold">{t("reviews.customerPhotos")}</h3>
          <p className="text-sm text-muted">{t("reviews.photoCount", { n: summary.photoCount })}</p>
        </div>
        {galleryStrip}
      </div>

      {hub?.mine ? (
        <article className="mt-6 rounded-lg border border-line bg-surface p-4">
          <p className="text-sm font-semibold">{t("reviews.your")}</p>
          <div className="mt-1">
            <Rating value={hub.mine.rating} />
          </div>
          {hub.mine.comment ? <p className="mt-2 text-sm leading-relaxed">{hub.mine.comment}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setCompose(true)}>
              {t("reviews.edit")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void removeMine()}>
              {t("reviews.delete")}
            </Button>
          </div>
        </article>
      ) : hub?.needOrder ? (
        <p className="mt-6 text-sm text-muted">{t("reviews.needOrderBody")}</p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {(["all", "photos", "5", "4", "3", "2", "1"] as const).map((id) => (
          <Chip key={id} active={filter === id} onClick={() => resetList({ filter: id })}>
            {id === "all" ? t("reviews.filterAll") : id === "photos" ? t("reviews.filterPhotos") : `${id} ★`}
          </Chip>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["recent", "high", "low"] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={`rounded-full px-3 py-1 text-xs font-medium ${sort === id ? "bg-header text-header-ink" : "bg-surface-muted text-muted"}`}
            onClick={() => resetList({ sort: id })}
          >
            {t(`reviews.sort${id[0].toUpperCase()}${id.slice(1)}` as "reviews.sortRecent")}
          </button>
        ))}
      </div>

      <h3 className="mt-6 font-semibold">{t("reviews.recent")}</h3>
      {reviews.length === 0 ? (
        <EmptyState
          title={t("reviews.emptyTitle")}
          body={hub?.canReview ? t("reviews.emptyFirst") : t("reviews.needOrderBody")}
          action={
            hub?.canReview ? (
              <Button className="mt-2" onClick={() => setCompose(true)}>
                {t("reviews.write")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="mt-3 grid gap-3">
          {reviews.map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              onOpen={(src) => void openGallery(src)}
              onReport={() => void report(review.id)}
              onDelete={review.mine ? () => void removeMine() : undefined}
            />
          ))}
        </div>
      )}
      {(hub?.total ?? 0) > reviews.length ? (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={() => setLimit((current) => current + (current <= 6 ? 14 : 10))}>
            {limit <= 6 ? t("reviews.seeAll") : t("reviews.loadMore")}
          </Button>
        </div>
      ) : null}

      {composer}
      {lightbox}
    </section>
  );
}

function ReviewItem({
  review,
  onOpen,
  onReport,
  onDelete,
  compact = false,
}: {
  review: HotelReview;
  onOpen: (src: string) => void;
  onReport?: () => void;
  onDelete?: () => void;
  compact?: boolean;
}) {
  const { t } = useApp();
  return (
    <article className={`rounded-lg border border-line bg-surface ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-start gap-3">
        <Avatar name={review.userName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{review.mine ? t("reviews.your") : review.userName}</p>
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted">{formatRelativeTime(review.createdAt)}</p>
              {review.mine && onDelete ? (
                <button type="button" className="text-xs font-medium text-muted hover:text-ink" onClick={onDelete}>
                  {t("reviews.delete")}
                </button>
              ) : onReport && !review.mine ? (
                <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink" onClick={onReport} aria-label={t("reviews.report")}>
                  <MoreHorizontal size={14} />
                  {compact ? null : t("reviews.report")}
                </button>
              ) : null}
            </div>
          </div>
          <div className="mt-1">
            <Rating value={review.rating} />
          </div>
          {review.comment ? (
            <p className={`mt-2 text-sm leading-relaxed ${compact ? "line-clamp-3" : ""}`}>{review.comment}</p>
          ) : null}
          {review.images?.length ? (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {review.images.map((src) => (
                <button key={src.slice(0, 32)} type="button" className="shrink-0 overflow-hidden rounded-md border border-line" onClick={() => onOpen(src)}>
                  <img src={src} alt={t("reviews.photos")} className="h-16 w-16 object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
