"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/AppShell";
import { LocationGate } from "@/components/maps/LocationGate";
import {
  CommentSheet,
  HotelSocialPost,
  PhotoGalleryModal,
  uniquePhotos,
} from "@/components/reviews/SocialReview";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, HotelReview, ReviewHub } from "@/lib/types";

function groupByHotel(reviews: HotelReview[]) {
  const groups = new Map<string, HotelReview[]>();
  for (const review of reviews) {
    const list = groups.get(review.hotelId) ?? [];
    list.push(review);
    groups.set(review.hotelId, list);
  }
  return [...groups.values()];
}

export default function ReviewsPage() {
  const { t, locale, coords } = useApp();
  const toast = useToast();
  const geo = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : "";
  const geoAmp = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const { data: reviews, reload: reloadFeed } = useQuery<HotelReview[]>(coords ? `/api/reviews${geo}` : null);
  const [photoHotel, setPhotoHotel] = useState<string | null>(null);
  const [commentHotelId, setCommentHotelId] = useState<string | null>(null);

  const { data: commentHotel, setData: setCommentHotel } = useQuery<Hotel>(
    commentHotelId ? `/api/hotels/${commentHotelId}${geo}` : null,
  );
  const { data: hub, reload: reloadHub } = useQuery<ReviewHub>(
    commentHotelId
      ? `/api/reviews?hotelId=${commentHotelId}&hub=1&sort=recent&limit=50&offset=0${geoAmp}`
      : null,
  );

  const groups = useMemo(
    () =>
      groupByHotel(
        (reviews ?? []).filter((review) => review.comment.trim() || review.images?.length || review.hotelImage),
      ),
    [reviews],
  );
  const photoGroup = groups.find((group) => group[0]?.hotelId === photoHotel) ?? [];
  const photoAlbum = uniquePhotos(
    [photoGroup[0]?.hotelImage],
    ...photoGroup.map((review) => review.images),
  );
  const sheetReviews = hub?.reviews ?? groups.find((g) => g[0]?.hotelId === commentHotelId) ?? [];

  async function removeMine() {
    const mine = hub?.mine;
    if (!mine) return;
    if (!window.confirm(t("reviews.deleteConfirm"))) return;
    try {
      const next = await api<Hotel>(`/api/reviews/${mine.id}`, { method: "DELETE" });
      setCommentHotel(next);
      await reloadHub();
      await reloadFeed();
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

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={t("nav.reviews")} backHref="/customer" />
      </div>
      {!coords ? (
        <div className="px-0">
          <p className="mb-4 text-sm text-muted">{t("reviews.pageBody")}</p>
          <LocationGate />
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          title={t("reviews.empty")}
          body={t("reviews.pageEmpty")}
          action={
            <Link href="/customer">
              <Button>{t("cart.exploreCta")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="-mx-4 lg:-mx-6">
          {groups.map((group) => {
            const latest = group[0];
            if (!latest) return null;
            const name = pickLocalized(locale, latest.hotelName ?? "", latest.hotelNameAm, latest.hotelNameOm);
            const average = group.reduce((sum, review) => sum + review.rating, 0) / group.length;
            return (
              <HotelSocialPost
                key={latest.hotelId}
                name={name}
                image={latest.hotelImage || latest.images?.[0]}
                rating={average}
                reviews={group.length}
                preview={group}
                onComment={() => setCommentHotelId(latest.hotelId)}
                onPhotos={() => setPhotoHotel(latest.hotelId)}
              />
            );
          })}
        </div>
      )}
      <PhotoGalleryModal
        open={Boolean(photoHotel)}
        title={t("reviews.photos")}
        photos={photoAlbum}
        onClose={() => setPhotoHotel(null)}
      />
      {commentHotel ? (
        <CommentSheet
          open={Boolean(commentHotelId)}
          title={t("reviews.commentCount", { n: hub?.total ?? sheetReviews.length })}
          reviews={sheetReviews}
          hotel={commentHotel}
          canReview={hub?.canReview}
          canEdit={hub?.canEdit}
          needOrder={hub?.needOrder}
          mine={hub?.mine}
          onClose={() => setCommentHotelId(null)}
          onHotel={(next) => {
            setCommentHotel(next);
            void reloadFeed();
          }}
          onSaved={async () => {
            await reloadHub();
            await reloadFeed();
          }}
          onReport={(id) => void report(id)}
          onDelete={() => void removeMine()}
          onOpenPhoto={(src) => {
            setPhotoHotel(commentHotelId);
            void src;
          }}
        />
      ) : null}
    </>
  );
}
