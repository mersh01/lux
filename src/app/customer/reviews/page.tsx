"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { LocationGate } from "@/components/maps/LocationGate";
import { HotelSocialPost, PhotoGalleryModal, uniquePhotos } from "@/components/reviews/SocialReview";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Primitives";
import { pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { HotelReview } from "@/lib/types";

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
  const router = useRouter();
  const geo = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : "";
  const { data: reviews } = useQuery<HotelReview[]>(coords ? `/api/reviews${geo}` : null);
  const [photoHotel, setPhotoHotel] = useState<string | null>(null);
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
                onComment={() => {
                  router.push(`/customer/restaurants/${latest.hotelId}?tab=reviews&comments=1`);
                }}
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
    </>
  );
}
