"use client";

import { ReviewComposer, ReviewSection } from "@/components/reviews/ReviewSection";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, HotelReview } from "@/lib/types";

export function CommentSheet({
  hotel,
  open,
  onClose,
  onHotel,
}: {
  hotel: Hotel;
  open: boolean;
  onClose: () => void;
  onHotel: (next: Hotel) => void;
}) {
  const { t, coords } = useApp();
  const geo = coords ? `&lat=${coords.lat}&lng=${coords.lng}` : "";
  const { data: reviews, reload } = useQuery<HotelReview[]>(open ? `/api/reviews?hotelId=${hotel.id}${geo}` : null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 grid place-items-end bg-black/50 sm:place-items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-lg bg-bg p-4 sm:rounded-lg">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{t("reviews.writeComment")}</h2>
          <button type="button" className="text-sm font-semibold text-primary" onClick={onClose}>
            {t("ui.close")}
          </button>
        </div>
        <ReviewComposer
          hotelId={hotel.id}
          mode="comment"
          initialRating={hotel.myRating ?? 0}
          initialComment={hotel.myComment ?? ""}
          initialImages={hotel.myImages ?? []}
          onSaved={async (next) => {
            onHotel(next);
            await reload();
          }}
        />
        <ReviewSection reviews={reviews ?? []} />
      </div>
    </div>
  );
}
