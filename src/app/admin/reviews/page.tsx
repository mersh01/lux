"use client";

import { useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { CommentSheet, HotelSocialPost, PhotoGalleryModal, uniquePhotos } from "@/components/reviews/SocialReview";
import { EmptyState } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, HotelReview } from "@/lib/types";

function groupByHotel(reviews: HotelReview[]) {
  const groups = new Map<string, HotelReview[]>();
  for (const review of reviews) {
    const list = groups.get(review.hotelId) ?? [];
    list.push(review);
    groups.set(review.hotelId, list);
  }
  return [...groups.values()];
}

function stubHotel(review: HotelReview): Hotel {
  return {
    id: review.hotelId,
    name: review.hotelName ?? "",
    nameAm: review.hotelNameAm,
    nameOm: review.hotelNameOm,
    description: "",
    image: review.hotelImage ?? "",
    address: "",
    packaging: "",
    ownerId: "",
    kind: "both",
    rating: review.rating,
    reviews: 1,
    categories: [],
  };
}

export default function AdminReviewsPage() {
  const { t, locale } = useApp();
  const { data: reviews, reload } = useQuery<HotelReview[]>("/api/reviews");
  const [openHotel, setOpenHotel] = useState<string | null>(null);
  const [photoHotel, setPhotoHotel] = useState<string | null>(null);
  const groups = useMemo(
    () =>
      groupByHotel((reviews ?? []).filter((review) => review.comment.trim() || review.images?.length || review.hotelImage)),
    [reviews],
  );
  const openGroup = groups.find((group) => group[0]?.hotelId === openHotel) ?? [];
  const photoGroup = groups.find((group) => group[0]?.hotelId === photoHotel) ?? [];
  const photos = uniquePhotos([photoGroup[0]?.hotelImage], ...photoGroup.map((review) => review.images));

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.reviews")} subtitle={t("reviews.adminBody")} />
      </div>
      {groups.length === 0 ? (
        <EmptyState title={t("reviews.emptyTitle")} body={t("reviews.deskEmpty")} />
      ) : (
        <div className="-mx-4 space-y-3 lg:-mx-6">
          {groups.map((group) => {
            const latest = group[0];
            if (!latest) return null;
            const name = pickLocalized(locale, latest.hotelName ?? "", latest.hotelNameAm, latest.hotelNameOm);
            const average = group.reduce((sum, review) => sum + review.rating, 0) / group.length;
            return (
              <div key={latest.hotelId} className="overflow-hidden border-b border-line bg-surface">
                <HotelSocialPost
                  name={name}
                  image={latest.hotelImage || latest.images?.[0]}
                  rating={average}
                  reviews={group.length}
                  preview={group}
                  onComment={() => setOpenHotel(latest.hotelId)}
                  onPhotos={() => setPhotoHotel(latest.hotelId)}
                />
              </div>
            );
          })}
        </div>
      )}
      {openGroup[0] ? (
        <CommentSheet
          open
          title={pickLocalized(locale, openGroup[0].hotelName ?? "", openGroup[0].hotelNameAm, openGroup[0].hotelNameOm)}
          reviews={openGroup}
          hotel={stubHotel(openGroup[0])}
          onClose={() => setOpenHotel(null)}
          onHotel={() => undefined}
          moderate
          onDelete={async (id) => {
            await api(`/api/reviews/${id}`, { method: "DELETE" });
            await reload();
          }}
          onOpenPhoto={() => {
            setPhotoHotel(openGroup[0]!.hotelId);
          }}
        />
      ) : null}
      <PhotoGalleryModal
        open={Boolean(photoHotel)}
        title={
          photoGroup[0]
            ? pickLocalized(locale, photoGroup[0].hotelName ?? "", photoGroup[0].hotelNameAm, photoGroup[0].hotelNameOm)
            : t("reviews.photos")
        }
        photos={photos}
        onClose={() => setPhotoHotel(null)}
      />
    </>
  );
}
