"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Primitives";
import {
  CommentSheet,
  HotelSocialPost,
  PhotoGalleryModal,
  uniquePhotos,
} from "@/components/reviews/SocialReview";
import { api } from "@/lib/api";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, ReviewHub } from "@/lib/types";

export function RestaurantReviews({
  hotel,
  onHotel,
}: {
  hotel: Hotel;
  onHotel: (next: Hotel) => void;
}) {
  const { t, locale, coords } = useApp();
  const toast = useToast();
  const search = useSearchParams();
  const [limit, setLimit] = useState(20);
  const [commentsOpen, setCommentsOpen] = useState(search.get("comments") === "1");
  const [photosOpen, setPhotosOpen] = useState(false);
  const [photoStart, setPhotoStart] = useState<string | undefined>();
  const geo = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const path = `/api/reviews?hotelId=${hotel.id}&hub=1&sort=recent&limit=${limit}&offset=0${geo}`;
  const { data, loading, error, reload } = useQuery<ReviewHub>(path);
  const name = pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm);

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
      </div>
    );
  }

  const hub = data;
  const feed = hub?.reviews ?? [];
  const photos = uniquePhotos(
    [hotel.image],
    hotel.gallery,
    ...feed.map((review) => review.images),
  );

  return (
    <section className="-mx-4 mt-4 lg:-mx-6">
      <HotelSocialPost
        name={name}
        image={hotel.image}
        rating={hotel.rating}
        reviews={hub?.total ?? hotel.reviews}
        preview={feed}
        onComment={() => setCommentsOpen(true)}
        onPhotos={(start) => {
          setPhotoStart(start);
          setPhotosOpen(true);
        }}
      />
      <CommentSheet
        open={commentsOpen}
        title={t("reviews.commentCount", { n: hub?.total ?? feed.length })}
        reviews={feed}
        hotel={hotel}
        canReview={hub?.canReview}
        canEdit={hub?.canEdit}
        needOrder={hub?.needOrder}
        mine={hub?.mine}
        onClose={() => setCommentsOpen(false)}
        onHotel={onHotel}
        onSaved={reload}
        onReport={(id) => void report(id)}
        onDelete={() => void removeMine()}
        onOpenPhoto={(src) => {
          setPhotoStart(src);
          setPhotosOpen(true);
        }}
      />
      <PhotoGalleryModal
        open={photosOpen}
        title={t("reviews.photos")}
        photos={photos}
        startSrc={photoStart}
        hotelId={hotel.id}
        onClose={() => {
          setPhotosOpen(false);
          setPhotoStart(undefined);
        }}
        onHotel={(images) => onHotel({ ...hotel, gallery: images })}
      />
      {(hub?.total ?? 0) > feed.length ? (
        <div className="flex justify-center px-4 py-4">
          <Button variant="secondary" onClick={() => setLimit((current) => current + 20)}>
            {t("reviews.loadMore")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
