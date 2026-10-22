"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Store } from "lucide-react";
import { Card, Photo, Rating } from "@/components/ui/Primitives";
import { HeartButton } from "@/components/ui/HeartButton";
import { DistanceChip } from "@/components/maps/DistanceChip";
import { MapModal } from "@/components/maps/MapModal";
import { formatMoney } from "@/lib/format";
import { venueOffersFood, venueOffersStay } from "@/lib/features";
import { pickLocalized } from "@/lib/i18n";
import { hasCoords } from "@/lib/geo";
import { useApp } from "@/lib/store";
import type { Hotel, MenuItem, Promotion } from "@/lib/types";

export function DishCard({
  item,
  hotelName,
  likes,
  onLike,
  href,
  onAdd,
}: {
  item: MenuItem;
  hotelName: string;
  likes: number;
  onLike?: () => void;
  href: string;
  onAdd?: () => void;
}) {
  const { locale, t } = useApp();
  const title = pickLocalized(locale, item.name, item.nameAm, item.nameOm);
  return (
    <article className="group relative overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <Link href={href} className="block">
        <div className="overflow-hidden">
          <Photo src={item.image} alt={title} className="aspect-[4/3] w-full transition-transform duration-300 group-hover:scale-[1.03]" />
        </div>
        <div className="p-3.5">
          <p className="line-clamp-2 text-sm font-semibold tracking-tight">{title}</p>
          <p className="mt-1 text-xs text-muted">{hotelName}</p>
          <p className="mt-2 text-base font-semibold text-ink">{formatMoney(item.price)}</p>
        </div>
      </Link>
      {onLike ? (
        <div className="absolute right-2 top-2 rounded-full bg-surface/90 p-1 shadow-card">
          <HeartButton
            liked={item.liked}
            count={likes}
            onClick={onLike}
            disabled={!item.liked && item.canLike === false}
            label={!item.liked && item.canLike === false ? t("item.needOrderToLike") : undefined}
          />
        </div>
      ) : null}
      {onAdd ? (
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            onAdd();
          }}
          className="absolute bottom-3.5 right-3.5 grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-ink transition-transform hover:scale-105"
          aria-label={t("item.add")}
        >
          <Plus size={16} strokeWidth={2} />
        </button>
      ) : null}
    </article>
  );
}

export function RestaurantCard({
  hotel,
}: {
  hotel: Hotel;
}) {
  const { locale, t } = useApp();
  const [mapOpen, setMapOpen] = useState(false);
  const name = pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm);
  const stay = venueOffersStay(hotel);
  const food = venueOffersFood(hotel);

  return (
    <>
      <Link href={`/customer/restaurants/${hotel.id}`} className="group block">
        <article className={`overflow-hidden rounded-lg border border-line bg-surface shadow-card ${hotel.comingSoon ? "opacity-80" : ""}`}>
          <div className="relative overflow-hidden">
            <Photo src={hotel.image} alt={name} className="aspect-[16/10] w-full transition-transform duration-300 group-hover:scale-[1.03]" />
            {hotel.comingSoon ? (
              <span className="absolute left-3 top-3 rounded-md bg-header/80 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-header-ink">
                {t("comingSoon")}
              </span>
            ) : null}
          </div>
          <div className="p-4">
            <h3 className="text-lg font-semibold tracking-tight">{name}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted">
              {hotel.comingSoon
                ? t("comingSoon")
                : pickLocalized(locale, hotel.description, hotel.descriptionAm, hotel.descriptionOm)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>{stay && food ? `${t("home.catRestaurants")} · ${t("home.catHotels")}` : stay ? t("home.catHotels") : t("home.catRestaurants")}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <Rating value={hotel.rating} reviews={hotel.reviews} compact />
              <DistanceChip
                to={hasCoords(hotel) ? { lat: hotel.lat!, lng: hotel.lng! } : null}
                area={hotel.address}
                onClick={() => setMapOpen(true)}
              />
            </div>
          </div>
        </article>
      </Link>
      <MapModal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        title={name}
        destination={{
          lat: hotel.lat ?? 0,
          lng: hotel.lng ?? 0,
          label: name,
        }}
      />
    </>
  );
}

export function MenuRow({
  item,
  likes,
  onAdd,
  onLike,
  href,
  heartLabel,
}: {
  item: MenuItem;
  likes: number;
  onAdd: () => void;
  onLike: () => void;
  href?: string;
  heartLabel?: string;
}) {
  const { locale, t } = useApp();
  const title = pickLocalized(locale, item.name, item.nameAm, item.nameOm);
  return (
    <Card className="flex items-center gap-3">
      <Link href={href ?? `/customer/items/${item.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Photo src={item.image} alt={title} className="h-20 w-20 shrink-0 rounded-md bg-surface-muted" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold tracking-tight">{title}</p>
          {item.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted">
              {pickLocalized(locale, item.description, item.descriptionAm, item.descriptionOm)}
            </p>
          ) : null}
          <p className="mt-1 text-sm font-semibold">{formatMoney(item.price)}</p>
        </div>
      </Link>
      <HeartButton
        liked={item.liked}
        count={likes}
        onClick={onLike}
        disabled={!item.liked && item.canLike === false}
        label={heartLabel ?? (!item.liked && item.canLike === false ? t("item.needOrderToLike") : undefined)}
      />
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex h-10 items-center gap-1 rounded-md bg-primary px-3 text-sm font-semibold text-primary-ink"
      >
        <Plus size={14} /> {t("item.add")}
      </button>
    </Card>
  );
}

export function VendorLine({ hotel }: { hotel: Hotel }) {
  const { locale } = useApp();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Store size={16} strokeWidth={1.75} className="text-accent" />
      <span>{pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}</span>
      <Rating value={hotel.rating} compact />
      <DistanceChip to={hasCoords(hotel) ? { lat: hotel.lat!, lng: hotel.lng! } : null} area={hotel.address} />
    </div>
  );
}

export function SearchHits({
  dishes,
  hotels,
  loading,
  onLike,
}: {
  dishes: MenuItem[];
  hotels: Hotel[];
  loading?: boolean;
  onLike: (item: MenuItem) => void;
}) {
  const { locale, t } = useApp();
  const byId = Object.fromEntries(hotels.map((hotel) => [hotel.id, hotel]));
  const dishHotelIds = new Set(dishes.map((item) => item.hotelId));
  const hotelHits = hotels.filter((hotel) => !dishHotelIds.has(hotel.id));

  return (
    <div className="absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-[min(70vh,28rem)] overflow-y-auto rounded-lg border border-line bg-surface shadow-card">
      <p className="sticky top-0 z-10 border-b border-line bg-surface px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
        {t("search.results")}
      </p>
      {loading ? (
        <div className="px-3 py-4">
          <p className="text-sm text-muted">{t("search.loading")}</p>
        </div>
      ) : dishes.length === 0 && hotelHits.length === 0 ? (
        <div className="px-3 py-4">
          <p className="text-sm font-semibold">{t("search.empty")}</p>
          <p className="mt-1 text-xs text-muted">{t("search.emptyBody")}</p>
        </div>
      ) : (
        <ul>
          {dishes.map((item) => {
            const hotel = byId[item.hotelId];
            const title = pickLocalized(locale, item.name, item.nameAm, item.nameOm);
            return (
              <li key={item.id} className="border-b border-line last:border-b-0">
                <div className="flex gap-3 p-3">
                  <Link href={`/customer/items/${item.id}`} className="flex min-w-0 flex-1 gap-3">
                    <Photo src={item.image} alt={title} className="h-16 w-16 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{title}</p>
                      <p className="truncate text-xs text-muted">
                        {hotel
                          ? pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)
                          : pickLocalized(locale, item.hotelName ?? "", item.hotelNameAm, item.hotelNameOm)}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold">{formatMoney(item.price)}</p>
                    </div>
                  </Link>
                  <HeartButton
                    liked={item.liked}
                    count={item.likes}
                    onClick={() => onLike(item)}
                    disabled={!item.liked && item.canLike === false}
                    label={!item.liked && item.canLike === false ? t("item.needOrderToLike") : undefined}
                  />
                </div>
              </li>
            );
          })}
          {hotelHits.map((hotel) => (
            <li key={hotel.id} className="border-b border-line last:border-b-0">
              <Link href={`/customer/restaurants/${hotel.id}`} className="flex gap-3 p-3">
                <Photo
                  src={hotel.image}
                  alt={pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
                  className="h-16 w-16 shrink-0 rounded-md"
                />
                <p className="truncate text-sm font-semibold">
                  {pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PromoStrip({ items }: { items: Promotion[] }) {
  const { locale, t } = useApp();
  if (!items.length) return null;
  return (
    <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto">
      {items.map((promo) => {
        const title = pickLocalized(locale, promo.title, promo.titleAm, promo.titleOm);
        const hotel = pickLocalized(locale, promo.hotelName ?? "", promo.hotelNameAm, promo.hotelNameOm);
        const body = pickLocalized(locale, promo.body, promo.bodyAm, promo.bodyOm);
        const isEvent = promo.type === "event" && Boolean(promo.eventLink);
        const label = promo.linkLabel?.trim() || (isEvent ? t("promo.typeEvent") : "");
        const className =
          "relative h-52 w-[88vw] max-w-[400px] shrink-0 snap-start overflow-hidden rounded-lg shadow-lg md:h-60 md:w-[360px]";
        const content = (
          <>
            {promo.image ? (
              <img src={promo.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 bg-header" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
            <div
              className="relative z-10 flex h-full flex-col justify-end p-4 text-white"
              style={{ textShadow: "0 1px 2px rgba(0,0,0,0.9), 0 8px 20px rgba(0,0,0,0.65)" }}
            >
              {hotel ? (
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white">{hotel}</p>
              ) : isEvent ? (
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
                  {t("promo.typeEvent")}
                </p>
              ) : null}
              <p className="mt-1 text-lg font-semibold leading-tight tracking-tight">{title}</p>
              {body ? <p className="mt-1 line-clamp-2 text-sm text-white/95">{body}</p> : null}
              {label ? (
                <span className="mt-3 inline-flex w-fit rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-ink">
                  {label}
                </span>
              ) : null}
            </div>
          </>
        );
        if (isEvent) {
          return (
            <a
              key={promo.id}
              href={promo.eventLink}
              target="_blank"
              rel="noopener noreferrer"
              className={className}
            >
              {content}
            </a>
          );
        }
        return (
          <Link key={promo.id} href={promo.href} className={className}>
            {content}
          </Link>
        );
      })}
    </div>
  );
}

/** Compact promo band for QR / in-venue menu — sits between restaurant header and categories. */
export function VenuePromoBand({ items }: { items: Promotion[] }) {
  const { locale, t } = useApp();
  if (!items.length) return null;
  return (
    <section className="mt-4" aria-label={t("home.promos")}>
      <div className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0.5">
        {items.map((promo) => {
          const title = pickLocalized(locale, promo.title, promo.titleAm, promo.titleOm);
          const body = pickLocalized(locale, promo.body, promo.bodyAm, promo.bodyOm);
          return (
            <article
              key={promo.id}
              className="relative flex h-24 w-[min(78vw,280px)] shrink-0 snap-start overflow-hidden rounded-md border border-line bg-surface shadow-card"
            >
              {promo.image ? (
                <img src={promo.image} alt="" className="h-full w-20 shrink-0 object-cover" />
              ) : (
                <div className="h-full w-20 shrink-0 bg-header" />
              )}
              <div className="flex min-w-0 flex-1 flex-col justify-center px-3 py-2">
                <p className="truncate text-sm font-semibold tracking-tight">{title}</p>
                {body ? <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{body}</p> : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
