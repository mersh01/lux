"use client";

import Link from "next/link";
import { ReviewComposer } from "@/components/reviews/ReviewSection";
import { Photo } from "@/components/ui/Primitives";
import { pickLocalized } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import type { Hotel } from "@/lib/types";

export function HomeRateStrip({
  hotels,
  onRated,
}: {
  hotels: Hotel[];
  onRated: (next: Hotel) => void;
}) {
  const { locale, t } = useApp();

  return (
    <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
      {hotels.map((hotel) => {
        const name = pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm);
        return (
          <article key={hotel.id} className="w-[72vw] max-w-[260px] shrink-0 snap-start overflow-hidden rounded-lg border border-line bg-surface">
            <Link href={`/customer/restaurants/${hotel.id}`}>
              <Photo src={hotel.image} alt={name} className="aspect-[16/10] w-full" />
            </Link>
            <div className="p-3">
              <Link href={`/customer/restaurants/${hotel.id}`} className="line-clamp-1 font-semibold">
                {name}
              </Link>
              <p className="mt-1 text-xs text-muted">{t("home.rateHint")}</p>
              <div className="mt-2">
                <ReviewComposer
                  hotelId={hotel.id}
                  mode="rate"
                  initialRating={hotel.myRating ?? 0}
                  onSaved={onRated}
                />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
