"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Primitives";
import { ReviewLightbox } from "@/components/reviews/ReviewLightbox";
import { SocialComposer, SocialReviewPost } from "@/components/reviews/SocialReview";
import { api } from "@/lib/api";
import { isMsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, ReviewHub, ReviewPhoto } from "@/lib/types";

export function RestaurantReviews({
  hotel,
  onHotel,
}: {
  hotel: Hotel;
  onHotel: (next: Hotel) => void;
}) {
  const { t, coords } = useApp();
  const toast = useToast();
  const [limit, setLimit] = useState(8);
  const [composeTick, setComposeTick] = useState(0);
  const [composePhoto, setComposePhoto] = useState(false);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [album, setAlbum] = useState<ReviewPhoto[]>([]);
  const geo = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const path = `/api/reviews?hotelId=${hotel.id}&hub=1&sort=recent&limit=${limit}&offset=0${geo}`;
  const { data, loading, error, reload } = useQuery<ReviewHub>(path);

  async function removeMine() {
    const mine = data?.mine;
    if (!mine) return;
    if (!window.confirm(t("reviews.deleteConfirm"))) return;
    try {
      const next = await api<Hotel>(`/api/reviews/${mine.id}`, { method: "DELETE" });
      onHotel(next);
      setComposeTick(0);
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

  function openPhotos(reviewImages: string[], start: string) {
    const photos: ReviewPhoto[] = reviewImages.map((src) => ({
      src,
      reviewId: start,
      userName: hotel.name,
      createdAt: "",
      comment: "",
      rating: 0,
    }));
    const index = photos.findIndex((item) => item.src === start);
    setAlbum(photos.length ? photos : [{ src: start, reviewId: start, userName: hotel.name, createdAt: "", comment: "", rating: 0 }]);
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
      <div className="mt-4 space-y-3">
        <Skeleton className="aspect-[16/10] w-full" />
        <Skeleton className="h-24" />
        <Skeleton className="aspect-[16/10] w-full" />
      </div>
    );
  }

  const hub = data;
  const feed = hub?.reviews ?? [];

  return (
    <section className="-mx-4 mt-4 lg:-mx-6">
      <SocialComposer
        key={composeTick}
        hotel={hotel}
        canReview={hub?.canReview}
        canEdit={hub?.canEdit}
        needOrder={hub?.needOrder}
        mine={hub?.mine}
        startOpen={composeTick > 0}
        startPhoto={composePhoto}
        onHotel={onHotel}
        onSaved={async () => {
          setComposeTick(0);
          setComposePhoto(false);
          await reload();
        }}
      />
      {feed.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">
          {hub?.canReview ? t("reviews.emptyFirst") : t("reviews.emptyTitle")}
        </p>
      ) : (
        <div>
          {feed.map((review) => (
            <SocialReviewPost
              key={review.id}
              review={review}
              cover={hotel.image}
              onOpenPhoto={(src) => openPhotos([hotel.image, ...(review.images ?? [])].filter(Boolean), src)}
              onComment={() => {
                setComposePhoto(false);
                setComposeTick((current) => current + 1);
              }}
              onAddPhoto={() => {
                setComposePhoto(true);
                setComposeTick((current) => current + 1);
              }}
              onReport={review.mine ? undefined : () => void report(review.id)}
              onDelete={review.mine ? () => void removeMine() : undefined}
            />
          ))}
        </div>
      )}
      {(hub?.total ?? 0) > feed.length ? (
        <div className="flex justify-center px-4 py-4">
          <Button variant="secondary" onClick={() => setLimit((current) => current + 10)}>
            {t("reviews.loadMore")}
          </Button>
        </div>
      ) : null}
      {photoIndex != null && album.length ? (
        <ReviewLightbox photos={album} index={photoIndex} onClose={() => setPhotoIndex(null)} onIndex={setPhotoIndex} />
      ) : null}
    </section>
  );
}
