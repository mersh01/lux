"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bike,
  Building2,
  Coffee,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { CustomerTopBar } from "@/components/layout/AppShell";
import { DishCard, PromoStrip, RestaurantCard, SearchHits } from "@/components/customer/Cards";
import { LocationGate } from "@/components/maps/LocationGate";
import { EmptyState, SearchInput, SectionHeader, Skeleton } from "@/components/ui/Primitives";
import { SortBar, type RestaurantSort } from "@/components/ui/SortBar";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { venueOffersFood, venueOffersStay } from "@/lib/features";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel as HotelType, MenuItem, Promotion } from "@/lib/types";

type PlatformFlags = {
  enableRestaurants?: boolean;
  enableHotels?: boolean;
  enableDelivery?: boolean;
  enablePickup?: boolean;
  enableDineIn?: boolean;
};

type View = "home" | "explore" | "restaurants" | "hotels" | "delivery" | "pickup" | "dine-in" | "rooms";

export default function CustomerHomePage() {
  return (
    <Suspense fallback={<div className="lux-skeleton h-64 rounded-lg" />}>
      <CustomerHomeInner />
    </Suspense>
  );
}

function CustomerHomeInner() {
  const { t, coords, refresh } = useApp();
  const toast = useToast();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as View) || "home";
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<RestaurantSort>("famous");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const geo = coords ? `lat=${coords.lat}&lng=${coords.lng}` : "";
  const hotelQuery = coords ? `/api/hotels?sort=${sort}&dir=${dir}&${geo}` : null;
  const { data: hotels, loading: hotelsLoading } = useQuery<HotelType[]>(hotelQuery);
  const { data: platform } = useQuery<PlatformFlags>("/api/settings");
  const restaurantsOn = platform?.enableRestaurants !== false;
  const hotelsOn = platform?.enableHotels !== false;
  const { data: menu, reload: reloadMenu, loading: menuLoading } = useQuery<MenuItem[]>(
    coords && restaurantsOn ? `/api/menu?popular=1&${geo}` : null,
  );
  const { data: promos } = useQuery<Promotion[]>(`/api/promotions${geo ? `?${geo}` : ""}`);
  const [hits, setHits] = useState<{ dishes: MenuItem[]; hotels: HotelType[] } | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setHits(null);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void api<{ dishes: MenuItem[]; hotels: HotelType[] }>(
        `/api/search?q=${encodeURIComponent(q)}${geo ? `&${geo}` : ""}`,
      )
        .then((data) => {
          if (!cancelled) setHits(data);
        })
        .catch(() => {
          if (!cancelled) setHits({ dishes: [], hotels: [] });
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, geo]);

  const hotelName = useMemo(
    () => Object.fromEntries((hotels ?? []).map((hotel) => [hotel.id, hotel.name])),
    [hotels],
  );

  const filteredHotels = useMemo(() => {
    const list = hotels ?? [];
    if (view === "restaurants" || view === "explore") {
      return restaurantsOn ? list.filter((hotel) => venueOffersFood(hotel)) : [];
    }
    if (view === "hotels" || view === "rooms") {
      return hotelsOn ? list.filter((hotel) => venueOffersStay(hotel)) : [];
    }
    if (view === "delivery") {
      return restaurantsOn
        ? list.filter((hotel) => venueOffersFood(hotel) && hotel.acceptsDelivery !== false && !hotel.comingSoon)
        : [];
    }
    if (view === "pickup") {
      return restaurantsOn
        ? list.filter((hotel) => venueOffersFood(hotel) && hotel.acceptsPickup !== false && !hotel.comingSoon)
        : [];
    }
    if (view === "dine-in") {
      return restaurantsOn
        ? list.filter((hotel) => venueOffersFood(hotel) && hotel.acceptsDineIn !== false && !hotel.comingSoon)
        : [];
    }
    return list;
  }, [hotels, view, restaurantsOn, hotelsOn]);

  const stays = useMemo(
    () => (hotelsOn ? (hotels ?? []).filter((hotel) => venueOffersStay(hotel)) : []),
    [hotels, hotelsOn],
  );
  const kitchens = useMemo(
    () => (restaurantsOn ? (hotels ?? []).filter((hotel) => venueOffersFood(hotel)) : []),
    [hotels, restaurantsOn],
  );

  async function likeDish(item: MenuItem) {
    if (!item.liked && item.canLike === false) {
      toast(t("item.needOrderToLike"));
      return;
    }
    try {
      await api(`/api/menu/${item.id}/like`, { method: "POST" });
      await reloadMenu();
      if (query.trim()) {
        setHits(await api(`/api/search?q=${encodeURIComponent(query.trim())}${geo ? `&${geo}` : ""}`));
      }
    } catch (err) {
      toast(errorText(err, t));
    }
  }

  async function addDish(item: MenuItem) {
    await api("/api/cart", { method: "POST", body: JSON.stringify({ menuItemId: item.id, quantity: 1 }) });
    await refresh();
    toast(t("item.addToCart"));
  }

  const listing = view !== "home";

  return (
    <>
      <div className="-mx-4 -mt-4 mb-2 lg:-mx-6 lg:mb-5">
        <CustomerTopBar />
      </div>

      <div className="relative z-20">
        <SearchInput value={query} onChange={setQuery} placeholder={t("search.placeholder")} />
        {query.trim() ? (
          <SearchHits
            dishes={hits?.dishes ?? []}
            hotels={hits?.hotels ?? []}
            loading={searching && !(hits?.dishes.length || hits?.hotels.length)}
            onLike={(item) => void likeDish(item)}
          />
        ) : null}
      </div>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 md:mt-4">
        {(
          [
            restaurantsOn ? (["restaurants", t("home.catRestaurants"), UtensilsCrossed] as const) : null,
            hotelsOn ? (["hotels", t("home.catHotels"), Building2] as const) : null,
            restaurantsOn && platform?.enableDelivery !== false
              ? (["delivery", t("home.catDelivery"), Bike] as const)
              : null,
            restaurantsOn && platform?.enablePickup !== false
              ? (["pickup", t("home.catTakeaway"), ShoppingBag] as const)
              : null,
            restaurantsOn && platform?.enableDineIn !== false
              ? (["dine-in", t("home.catDineIn"), Coffee] as const)
              : null,
          ] as const
        )
          .filter(Boolean)
          .map((entry) => {
            const [id, label, Icon] = entry!;
            return (
              <Link
                key={id}
                href={`/customer?view=${id}`}
                className={`inline-flex shrink-0 items-center gap-2 rounded-md border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  view === id ? "border-header bg-header text-header-ink" : "border-line bg-surface text-ink hover:border-ink/20"
                }`}
              >
                <Icon size={16} strokeWidth={1.75} />
                {label}
              </Link>
            );
          })}
      </div>

      {promos && promos.length > 0 && !listing ? (
        <section className="mt-5 md:mt-8">
          <PromoStrip items={promos} />
        </section>
      ) : null}

      {!listing && restaurantsOn ? (
        <section className="mt-5 md:mt-8">
          <SectionHeader title={t("home.popular")} />
          {menuLoading && !menu ? (
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-4 md:overflow-visible md:pb-0">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/3] w-[68vw] max-w-[240px] shrink-0 snap-start md:w-auto md:max-w-none" />
              ))}
            </div>
          ) : !coords ? (
            null
          ) : !menu?.length ? (
            <EmptyState title={t("home.noDishes")} body={t("home.noDishesBody")} />
          ) : (
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-3 md:overflow-visible md:pb-0 lg:grid-cols-4">
              {menu.map((item) => (
                <div key={item.id} className="w-[68vw] max-w-[240px] shrink-0 snap-start md:w-auto md:max-w-none">
                  <DishCard
                    item={item}
                    hotelName={item.hotelName ?? hotelName[item.hotelId] ?? ""}
                    likes={item.likes}
                    onLike={() => void likeDish(item)}
                    onAdd={() => void addDish(item)}
                    href={`/customer/items/${item.id}`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {(listing || restaurantsOn) ? (
      <section className="mt-6 md:mt-10">
        <SectionHeader
          title={
            view === "hotels" || view === "rooms"
              ? t("home.popularHotels")
              : listing
                ? t("home.nearby")
                : t("home.nearby")
          }
        />
        <SortBar sort={sort} dir={dir} onSort={setSort} onDir={() => setDir((value) => (value === "desc" ? "asc" : "desc"))} />
        {hotelsLoading && !hotels ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
          ) : !coords ? (
          <LocationGate />
        ) : !(listing ? filteredHotels : kitchens).length ? (
          <EmptyState title={t("home.noHotels")} body={t("home.noHotelsBody")} />
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(listing ? filteredHotels : kitchens).map((hotel) => (
              <RestaurantCard key={hotel.id} hotel={hotel} />
            ))}
          </div>
        )}
      </section>
      ) : null}

      {!listing && hotelsOn && stays.length > 0 ? (
        <section className="mt-6 md:mt-10">
          <SectionHeader
            title={t("home.popularHotels")}
            action={
              <Link href="/customer?view=hotels" className="text-sm font-medium text-primary">
                {t("home.seeAll")}
              </Link>
            }
          />
          <div className="grid gap-4 md:grid-cols-2">
            {stays.map((hotel) => (
              <RestaurantCard key={hotel.id} hotel={hotel} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
