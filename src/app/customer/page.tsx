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
import { HomeRateStrip } from "@/components/reviews/HomeRateStrip";
import { EmptyState, SearchInput, SectionHeader, Skeleton } from "@/components/ui/Primitives";
import { SortBar, type RestaurantSort } from "@/components/ui/SortBar";
import { api } from "@/lib/api";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel as HotelType, MenuItem, Promotion } from "@/lib/types";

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
  const { data: hotels, setData: setHotels, loading: hotelsLoading } = useQuery<HotelType[]>(hotelQuery);
  const { data: menu, reload: reloadMenu, loading: menuLoading } = useQuery<MenuItem[]>(
    coords ? `/api/menu?popular=1&${geo}` : null,
  );
  const { data: promos } = useQuery<Promotion[]>(coords ? `/api/promotions?${geo}` : null);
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
    if (view === "restaurants" || view === "explore") return list.filter((hotel) => hotel.kind !== "hotel");
    if (view === "hotels" || view === "rooms") return list.filter((hotel) => hotel.kind !== "restaurant");
    if (view === "delivery") return list.filter((hotel) => hotel.acceptsDelivery !== false && !hotel.comingSoon);
    if (view === "pickup") return list.filter((hotel) => hotel.acceptsPickup !== false && !hotel.comingSoon);
    if (view === "dine-in") return list.filter((hotel) => hotel.acceptsDineIn !== false && !hotel.comingSoon);
    return list;
  }, [hotels, view]);

  const stays = useMemo(
    () => (hotels ?? []).filter((hotel) => hotel.kind === "hotel" || hotel.kind === "both"),
    [hotels],
  );
  const kitchens = useMemo(
    () => (hotels ?? []).filter((hotel) => hotel.kind !== "hotel"),
    [hotels],
  );

  async function likeDish(item: MenuItem) {
    await api(`/api/menu/${item.id}/like`, { method: "POST" });
    await reloadMenu();
    if (query.trim()) {
      setHits(await api(`/api/search?q=${encodeURIComponent(query.trim())}${geo ? `&${geo}` : ""}`));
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
            ["restaurants", t("home.catRestaurants"), UtensilsCrossed],
            ["hotels", t("home.catHotels"), Building2],
            ["delivery", t("home.catDelivery"), Bike],
            ["pickup", t("home.catTakeaway"), ShoppingBag],
            ["dine-in", t("home.catDineIn"), Coffee],
          ] as const
        ).map(([id, label, Icon]) => (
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
        ))}
      </div>

      {!listing ? (
        <section className="mt-5 md:mt-8">
          <SectionHeader
            title={t("home.rateNearby")}
            action={
              <Link href="/customer/reviews" className="text-sm font-medium text-primary">
                {t("home.seeAll")}
              </Link>
            }
          />
          {!coords ? (
            <LocationGate />
          ) : hotelsLoading && !hotels ? (
            <div className="no-scrollbar flex gap-3 overflow-x-auto">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-48 w-[72vw] max-w-[260px] shrink-0" />
              ))}
            </div>
          ) : !kitchens.length ? (
            <EmptyState title={t("home.noHotels")} body={t("home.noHotelsBody")} />
          ) : (
            <HomeRateStrip
              hotels={kitchens}
              onRated={(next) => setHotels((current) => (current ?? []).map((row) => (row.id === next.id ? next : row)))}
            />
          )}
        </section>
      ) : null}

      {promos && promos.length > 0 && !listing ? (
        <section className="mt-5 md:mt-8">
          <PromoStrip items={promos} />
        </section>
      ) : null}

      {!listing ? (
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
        ) : !filteredHotels.length ? (
          <EmptyState title={t("home.noHotels")} body={t("home.noHotelsBody")} />
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(listing ? filteredHotels : kitchens).map((hotel) => (
              <RestaurantCard key={hotel.id} hotel={hotel} />
            ))}
          </div>
        )}
      </section>

      {!listing && stays.length > 0 ? (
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
