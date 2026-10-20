"use client";

import { useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { CommentRow, HotelSocialPost, PhotoGalleryModal, uniquePhotos } from "@/components/reviews/SocialReview";
import { EmptyState } from "@/components/ui/Primitives";
import { pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, HotelReview } from "@/lib/types";

type HotelStats = { hotel: Hotel | null };

export default function HotelReviewsPage() {
  const { user, locale, t } = useApp();
  const { data: stats } = useQuery<HotelStats>("/api/stats");
  const hotel = stats?.hotel;
  const hotelId = user?.hotelId || hotel?.id;
  const { data: reviews } = useQuery<HotelReview[]>(hotelId ? `/api/reviews?hotelId=${hotelId}` : null);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [photoStart, setPhotoStart] = useState<string | undefined>();
  const [album, setAlbum] = useState<string[] | null>(null);
  const list = reviews ?? [];
  const name = hotel
    ? pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)
    : t("nav.reviews");
  const photos = useMemo(
    () => uniquePhotos(hotel?.gallery, [hotel?.image], ...list.map((review) => review.images)),
    [hotel?.gallery, hotel?.image, list],
  );
  const shown = album ?? photos;

  return (
    <AccessGate module="dashboard">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.reviews")} subtitle={t("reviews.deskBody")} />
      </div>
      {!hotelId ? (
        <EmptyState title={t("hotel.noHotel")} body={t("hotel.noHotelBody")} />
      ) : list.length === 0 && !hotel?.image ? (
        <EmptyState title={t("reviews.emptyTitle")} body={t("reviews.deskEmpty")} />
      ) : (
        <div className="-mx-4 overflow-hidden rounded-lg border border-line bg-surface lg:-mx-6">
          <HotelSocialPost
            name={name}
            image={hotel?.image || list[0]?.images?.[0]}
            rating={hotel?.rating ?? (list.length ? list.reduce((sum, row) => sum + row.rating, 0) / list.length : 0)}
            reviews={hotel?.reviews ?? list.length}
            preview={list}
            onComment={() => undefined}
            onPhotos={(start) => {
              setPhotoStart(start);
              setPhotosOpen(true);
            }}
          />
          <div className="border-t border-line">
            {list.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">{t("reviews.deskEmpty")}</p>
            ) : (
              list.map((review) => (
                <CommentRow
                  key={review.id}
                  review={review}
                  onOpenPhoto={(src) => {
                    setPhotoStart(src);
                    setPhotosOpen(true);
                  }}
                />
              ))
            )}
          </div>
        </div>
      )}
      <PhotoGalleryModal
        open={photosOpen}
        title={name}
        photos={shown}
        hotelId={hotelId}
        startSrc={photoStart}
        onClose={() => {
          setPhotosOpen(false);
          setPhotoStart(undefined);
        }}
        onHotel={(images) => setAlbum(uniquePhotos(images, shown))}
      />
    </AccessGate>
  );
}
