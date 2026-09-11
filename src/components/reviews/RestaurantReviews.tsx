"use client";

import { useMemo, useRef, useState } from "react";
import { ImagePlus, MoreHorizontal } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip, EmptyState, Rating, Skeleton } from "@/components/ui/Primitives";
import { ReviewComposer } from "@/components/reviews/ReviewSection";
import { ReviewLightbox } from "@/components/reviews/ReviewLightbox";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { fileToReviewImage } from "@/lib/reviewImages";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, HotelReview, ReviewHub, ReviewPhoto } from "@/lib/types";

type Filter = "all" | "photos" | "5" | "4" | "3" | "2" | "1";
type Sort = "recent" | "high" | "low";

function ownerAlbum(hotel: Hotel, locale: "en" | "am" | "om"): ReviewPhoto[] {
  const name = pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm);
  const seen = new Set<string>();
  const photos: ReviewPhoto[] = [];
  for (const src of [hotel.image, ...(hotel.gallery ?? [])]) {
    if (!src || seen.has(src)) continue;
    seen.add(src);
    photos.push({
      src,
      reviewId: `owner-${src.slice(0, 24)}`,
      userName: name,
      createdAt: "",
      comment: "",
      rating: 0,
    });
  }
  return photos;
}

export function RestaurantReviews({
  hotel,
  onHotel,
}: {
  hotel: Hotel;
  onHotel: (next: Hotel) => void;
}) {
  const { t, locale, coords } = useApp();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [limit, setLimit] = useState(6);
  const [compose, setCompose] = useState(false);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [album, setAlbum] = useState<ReviewPhoto[]>([]);
  const [guestGallery, setGuestGallery] = useState<ReviewPhoto[] | null>(null);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const geo = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const stars = filter === "all" || filter === "photos" ? "" : `&stars=${filter}`;
  const photos = filter === "photos" ? "&photos=1" : "";
  const path = `/api/reviews?hotelId=${hotel.id}&hub=1&sort=${sort}&limit=${limit}&offset=0${stars}${photos}${geo}`;
  const { data, loading, error, reload } = useQuery<ReviewHub>(path);
  const ownerPhotos = useMemo(() => ownerAlbum(hotel, locale), [hotel, locale]);
  const guestThumbs = useMemo(() => (data?.gallery ?? []).slice(0, 6), [data?.gallery]);
  const extraGuests = Math.max(0, (data?.summary.photoCount ?? 0) - guestThumbs.length);

  async function removeMine() {
    const mine = data?.mine;
    if (!mine) return;
    if (!window.confirm(t("reviews.deleteConfirm"))) return;
    try {
      const next = await api<Hotel>(`/api/reviews/${mine.id}`, { method: "DELETE" });
      onHotel(next);
      setCompose(false);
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

  function openAlbum(photos: ReviewPhoto[], start: number | string) {
    const index = typeof start === "number" ? start : photos.findIndex((item) => item.src === start);
    setAlbum(photos);
    setPhotoIndex(index >= 0 ? index : 0);
  }

  async function openGuestGallery(start: number | string) {
    let photos = guestGallery ?? data?.gallery ?? [];
    if ((data?.summary.photoCount ?? 0) > photos.length) {
      try {
        const pack = await api<{ gallery: ReviewPhoto[] }>(`/api/reviews?hotelId=${hotel.id}&gallery=1${geo}`);
        photos = pack.gallery;
        setGuestGallery(photos);
      } catch {
        /* keep the preview already on the page */
      }
    }
    openAlbum(photos, start);
  }

  async function addOwnerPhotos(files: FileList | null) {
    if (!files?.length) return;
    setGalleryBusy(true);
    try {
      let nextImages = hotel.gallery ?? [];
      for (const file of Array.from(files)) {
        const image = await fileToReviewImage(file);
        const result = await api<{ images: string[] }>(`/api/hotels/${hotel.id}/gallery`, {
          method: "POST",
          body: JSON.stringify({ image, lat: coords?.lat, lng: coords?.lng }),
        });
        nextImages = result.images;
      }
      onHotel({ ...hotel, gallery: nextImages });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      toast(isMsgKey(message) ? t(message) : t("reviews.photoFail"));
    } finally {
      setGalleryBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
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
      <div className="mt-8 space-y-4">
        <Skeleton className="h-24" />
        <div className="flex gap-2 overflow-hidden">
          <Skeleton className="h-24 w-24 shrink-0" />
          <Skeleton className="h-24 w-24 shrink-0" />
          <Skeleton className="h-24 w-24 shrink-0" />
        </div>
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  const hub = data;
  const others = (hub?.reviews ?? []).filter((review) => !review.mine);
  const showComposer = Boolean(hub?.canReview) || (Boolean(hub?.canEdit) && compose);

  return (
    <section className="mt-8 space-y-8">
      <PhotoStrip
        title={t("reviews.ownerPhotos")}
        countLabel={t("reviews.photoCount", { n: ownerPhotos.length })}
        photos={ownerPhotos}
        emptyTitle={t("reviews.ownerPhotosEmpty")}
        emptyBody={t("reviews.galleryHint")}
        onOpen={(index) => openAlbum(ownerPhotos, index)}
        addLabel={t("reviews.addGallery")}
        onAdd={() => fileRef.current?.click()}
        busy={galleryBusy}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => void addOwnerPhotos(event.target.files)}
      />

      <PhotoStrip
        title={t("reviews.guestPhotos")}
        countLabel={t("reviews.photoCount", { n: hub?.summary.photoCount ?? 0 })}
        photos={guestThumbs}
        extra={extraGuests}
        emptyTitle={t("reviews.galleryEmpty")}
        emptyBody={t("reviews.galleryShare")}
        onOpen={(index) => void openGuestGallery(index === guestThumbs.length - 1 && extraGuests > 0 ? 0 : index)}
      />

      <div>
        <h3 className="font-semibold">{t("reviews.comments")}</h3>
        {hub?.needOrder && !hub.canReview && !hub.canEdit ? (
          <p className="mt-2 text-sm text-muted">{t("reviews.needOrderBody")}</p>
        ) : null}
        {showComposer ? (
          <div className="mt-3">
            <p className="mb-2 text-sm text-muted">{t("reviews.howWas")}</p>
            <ReviewComposer
              hotelId={hotel.id}
              mode="full"
              initialRating={hotel.myRating ?? hub?.mine?.rating ?? 0}
              initialComment={hotel.myComment ?? hub?.mine?.comment ?? ""}
              initialImages={hotel.myImages ?? hub?.mine?.images ?? []}
              onCancel={hub?.mine ? () => setCompose(false) : undefined}
              onSaved={async (next) => {
                onHotel(next);
                setCompose(false);
                await reload();
              }}
            />
          </div>
        ) : hub?.mine ? (
          <article className="mt-3 rounded-lg border border-line bg-surface p-4">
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
        ) : null}
      </div>

      <div>
        <h3 className="font-semibold">{t("reviews.others")}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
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
        {others.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            {hub?.canReview ? t("reviews.emptyFirst") : t("reviews.emptyTitle")}
          </p>
        ) : (
          <div className="mt-3 grid gap-3">
            {others.map((review) => (
              <ReviewItem
                key={review.id}
                review={review}
                onOpen={(src) => void openGuestGallery(src)}
                onReport={() => void report(review.id)}
              />
            ))}
          </div>
        )}
        {(hub?.total ?? 0) > (hub?.reviews.length ?? 0) ? (
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" onClick={() => setLimit((current) => current + (current <= 6 ? 14 : 10))}>
              {limit <= 6 ? t("reviews.seeAll") : t("reviews.loadMore")}
            </Button>
          </div>
        ) : null}
      </div>

      {photoIndex != null && album.length ? (
        <ReviewLightbox photos={album} index={photoIndex} onClose={() => setPhotoIndex(null)} onIndex={setPhotoIndex} />
      ) : null}
    </section>
  );
}

function PhotoStrip({
  title,
  countLabel,
  photos,
  extra = 0,
  emptyTitle,
  emptyBody,
  onOpen,
  addLabel,
  onAdd,
  busy,
}: {
  title: string;
  countLabel?: string;
  photos: ReviewPhoto[];
  extra?: number;
  emptyTitle: string;
  emptyBody?: string;
  onOpen: (index: number) => void;
  addLabel?: string;
  onAdd?: () => void;
  busy?: boolean;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <div className="flex items-center gap-3">
          {countLabel ? <p className="text-sm text-muted">{countLabel}</p> : null}
          {onAdd ? (
            <button
              type="button"
              disabled={busy}
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary disabled:opacity-50"
              onClick={onAdd}
            >
              <ImagePlus size={16} />
              {addLabel}
            </button>
          ) : null}
        </div>
      </div>
      {photos.length === 0 ? (
        <div className="mt-3">
          <p className="text-sm font-medium">{emptyTitle}</p>
          {emptyBody ? <p className="mt-1 text-sm text-muted">{emptyBody}</p> : null}
        </div>
      ) : (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto sm:grid sm:grid-cols-6">
          {photos.map((photo, index) => (
            <button
              key={`${photo.reviewId}-${index}`}
              type="button"
              className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md border border-line sm:aspect-square sm:h-auto sm:w-auto"
              onClick={() => onOpen(index)}
            >
              <img src={photo.src} alt="" className="h-full w-full object-cover" />
              {index === photos.length - 1 && extra > 0 ? (
                <span className="absolute inset-0 grid place-items-center bg-black/55 text-sm font-semibold text-white">
                  +{extra}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewItem({
  review,
  onOpen,
  onReport,
}: {
  review: HotelReview;
  onOpen: (src: string) => void;
  onReport?: () => void;
}) {
  const { t } = useApp();
  return (
    <article className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <Avatar name={review.userName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{review.userName}</p>
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted">{formatRelativeTime(review.createdAt)}</p>
              {onReport ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
                  onClick={onReport}
                  aria-label={t("reviews.report")}
                >
                  <MoreHorizontal size={14} />
                  {t("reviews.report")}
                </button>
              ) : null}
            </div>
          </div>
          <div className="mt-1">
            <Rating value={review.rating} />
          </div>
          {review.comment ? <p className="mt-2 text-sm leading-relaxed">{review.comment}</p> : null}
          {review.images?.length ? (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {review.images.map((src) => (
                <button
                  key={src.slice(0, 32)}
                  type="button"
                  className="shrink-0 overflow-hidden rounded-md border border-line"
                  onClick={() => onOpen(src)}
                >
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
