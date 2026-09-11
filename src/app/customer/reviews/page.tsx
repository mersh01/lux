"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { LocationGate } from "@/components/maps/LocationGate";
import { SocialReviewPost } from "@/components/reviews/SocialReview";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Primitives";
import { useApp, useQuery } from "@/lib/store";
import type { HotelReview } from "@/lib/types";
import { useState } from "react";
import Link from "next/link";

export default function ReviewsPage() {
  const { t, coords } = useApp();
  const geo = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : "";
  const { data: reviews } = useQuery<HotelReview[]>(coords ? `/api/reviews${geo}` : null);
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);
  const commented = (reviews ?? []).filter((review) => review.comment.trim() || review.images?.length || review.hotelImage);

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
      ) : commented.length === 0 ? (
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
          {commented.map((review) => (
            <SocialReviewPost key={review.id} review={review} onOpenPhoto={setOpenPhoto} />
          ))}
        </div>
      )}
      {openPhoto ? (
        <button type="button" className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4" onClick={() => setOpenPhoto(null)}>
          <img src={openPhoto} alt="" className="max-h-[85vh] max-w-full rounded-lg object-contain" />
        </button>
      ) : null}
    </>
  );
}
