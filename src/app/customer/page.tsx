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
  const hotelQuery = `/api/hotels?sort=${sort}&dir=${dir}${coords ? `&lat=${coords.lat}&lng=${coords.lng}` : ""}`;
  const { data: hotels, setData: setHotels, loading: hotelsLoading } = useQuery<HotelType[]>(hotelQuery);
  const { data: menu, reload: reloadMenu, loading: menuLoading } = useQuery<MenuItem[]>("/api/menu?popular=1");
  const { data: promos } = useQuery<Promotion[]>("/api/promotions");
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
      void api<{ dishes: MenuItem[]; hotels: HotelType[] }>(`/api/search?q=${encodeURIComponent(q)}`)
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
  }, [query]);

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
      setHits(await api(`/api/search?q=${encodeURIComponent(query.trim())}`));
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
      <div className="-mx-4 -mt-5 mb-6 lg:-mx-6">
        <CustomerTopBar />
      </div>

      <section className="rounded-lg border border-line bg-surface px-5 py-8 shadow-card md:px-8 md:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{t("brand")}</p>
        <h1 className="mt-2 max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">{t("home.heroTitle")}</h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted md:text-base">{t("home.heroSubtitle")}</p>
        <div className="relative z-20 mt-6 max-w-xl">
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
      </section>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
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

      {promos && promos.length > 0 && !listing ? (
        <section className="mt-8">
          <PromoStrip items={promos} />
        </section>
      ) : null}

      {!listing ? (
        <section className="mt-8">
          <SectionHeader title={t("home.popular")} />
          {menuLoading && !menu ? (
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-4 md:overflow-visible md:pb-0">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/3] w-[68vw] max-w-[240px] shrink-0 snap-start md:w-auto md:max-w-none" />
              ))}
            </div>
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

      <section className="mt-10">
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
        ) : !filteredHotels.length ? (
          <EmptyState title={t("home.noHotels")} body={t("home.noHotelsBody")} />
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(listing ? filteredHotels : kitchens).map((hotel) => (
              <RestaurantCard
                key={hotel.id}
                hotel={hotel}
                onRated={(next) =>
                  setHotels((current) => (current ?? []).map((row) => (row.id === next.id ? next : row)))
                }
              />
            ))}
          </div>
        )}
      </section>

      {!listing && stays.length > 0 ? (
        <section className="mt-10">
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
              <RestaurantCard
                key={hotel.id}
                hotel={hotel}
                onRated={(next) =>
                  setHotels((current) => (current ?? []).map((row) => (row.id === next.id ? next : row)))
                }
              />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
