"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { MenuRow } from "@/components/customer/Cards";
import { Chip, EmptyState, Rating } from "@/components/ui/Primitives";
import { DistanceChip } from "@/components/maps/DistanceChip";
import { MapModal } from "@/components/maps/MapModal";
import { StayDatePicker } from "@/components/booking/StayDatePicker";
import { RestaurantReviews } from "@/components/reviews/RestaurantReviews";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import { isMsgKey, pickLocalized, type MsgKey } from "@/lib/i18n";
import { firstOpenNight, blockedNights, roomIsBookable, stayIsOpen, todayStamp } from "@/lib/roomAvailability";
import type { Booking, DiningTable, Hotel, MenuItem, PaymentMethod, Room } from "@/lib/types";

const CATEGORIES = ["All", "Beverages", "Fasting", "Regular"] as const;

export default function RestaurantPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const tableToken = search.get("table") || "";
  const router = useRouter();
  const { refresh, cartCount, locale, t, coords } = useApp();
  const toast = useToast();
  const geo = coords ? `${tableToken ? "&" : "?"}lat=${coords.lat}&lng=${coords.lng}` : "";
  const { data: hotel, setData: setHotel, error } = useQuery<Hotel>(
    `/api/hotels/${params.id}${tableToken ? `?table=${tableToken}` : ""}${geo}`,
  );
  const { data: menu, reload: reloadMenu } = useQuery<MenuItem[]>(
    `/api/menu?hotelId=${params.id}${coords ? `&lat=${coords.lat}&lng=${coords.lng}` : ""}`,
  );
  const { data: rooms, reload: reloadRooms } = useQuery<Room[]>(`/api/rooms?hotelId=${params.id}`);
  const { data: seated } = useQuery<{ table: DiningTable } | null>(
    tableToken ? `/api/tables?token=${tableToken}` : null,
  );

  useEffect(() => {
    if (!seated?.table) return;
    sessionStorage.setItem(
      "lux_table",
      JSON.stringify({ token: seated.table.token, label: seated.table.label, hotelId: seated.table.hotelId }),
    );
  }, [seated]);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [mapOpen, setMapOpen] = useState(false);
  const requestedTab = search.get("tab");
  const [tab, setTabState] = useState<"reviews" | "menu">(
    requestedTab === "reviews" || requestedTab === "about" ? "reviews" : "menu",
  );

  function setTab(next: "reviews" | "menu") {
    setTabState(next);
    const nextSearch = new URLSearchParams(search.toString());
    if (next === "menu") nextSearch.delete("tab");
    else nextSearch.set("tab", next);
    const query = nextSearch.toString();
    router.replace(`/customer/restaurants/${params.id}${query ? `?${query}` : ""}`, { scroll: false });
  }
  const items = useMemo(
    () => (menu ?? []).filter((item) => category === "All" || item.category === category),
    [category, menu],
  );

  async function add(item: MenuItem) {
    await api("/api/cart", { method: "POST", body: JSON.stringify({ menuItemId: item.id, quantity: 1 }) });
    await refresh();
    toast(t("item.addToCart"));
  }

  async function like(item: MenuItem) {
    await api(`/api/menu/${item.id}/like`, { method: "POST" });
    await reloadMenu();
  }

  if (error) return <EmptyState title={t("city.blocked")} body={t("city.blockedBody")} />;
  if (!hotel) return <EmptyState title={t("rest.loading")} body={t("rest.loadingBody")} />;

  return (
    <div className="-mx-4 -mt-4 lg:-mx-6">
      <div className="relative">
        {hotel.image ? (
          <img
            src={hotel.image}
            alt={pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
            className="h-40 w-full object-cover sm:h-52 md:h-64 lg:h-72"
          />
        ) : (
          <div className="grid h-40 place-items-center bg-surface-muted sm:h-52 md:h-64 lg:h-72">No photo</div>
        )}
        <Link
          href="/customer"
          className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-header/70 text-header-ink"
          aria-label="Back"
        >
          ←
        </Link>
      </div>
      <div className="px-4 pb-8 lg:px-6">
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">
          {pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
        </h1>
        {seated?.table ? (
          <p className="mt-2 text-sm font-semibold text-primary">{t("table.seated", { name: seated.table.label })}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
          <Rating value={hotel.rating} reviews={hotel.reviews} />
          <span>
            {t("packaging")}: {hotel.packaging}
          </span>
          <DistanceChip
            to={hotel.lat && hotel.lng ? { lat: hotel.lat, lng: hotel.lng } : null}
            area={hotel.address}
            onClick={() => setMapOpen(true)}
          />
        </div>
        <MapModal
          open={mapOpen}
          onClose={() => setMapOpen(false)}
          title={pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
          destination={{
            lat: hotel.lat ?? 0,
            lng: hotel.lng ?? 0,
            label: pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm),
          }}
        />
        <div
          role="tablist"
          aria-label={pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
          className="sticky top-0 z-20 -mx-4 mt-5 grid grid-cols-2 gap-1 border-b border-line bg-bg/95 px-4 py-2 backdrop-blur lg:-mx-6 lg:px-6"
          onKeyDown={(event) => {
            const order = ["menu", "reviews"] as const;
            const index = order.indexOf(tab);
            if (event.key === "ArrowRight") {
              event.preventDefault();
              setTab(order[(index + 1) % order.length]);
            }
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              setTab(order[(index - 1 + order.length) % order.length]);
            }
          }}
        >
          {([
            ["menu", t("nav.menu")],
            ["reviews", t("nav.reviews")],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`rest-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`rest-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              className={`h-10 rounded-md text-sm font-semibold transition-colors ${
                tab === id ? "bg-header text-header-ink" : "text-muted hover:text-ink"
              }`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "reviews" ? (
          <section id="rest-panel-reviews" role="tabpanel" aria-labelledby="rest-tab-reviews" className="mt-5">
            <RestaurantAbout hotel={hotel} />
            <RestaurantReviews hotel={hotel} onHotel={setHotel} />
          </section>
        ) : null}

        {tab === "menu" ? (
          <section id="rest-panel-menu" role="tabpanel" aria-labelledby="rest-tab-menu">
            <div className="no-scrollbar sticky top-14 z-10 -mx-4 mt-3 flex gap-2 overflow-x-auto border-b border-line bg-bg/95 px-4 py-3 backdrop-blur lg:-mx-6 lg:px-6">
              {CATEGORIES.map((entry) => (
                <Chip key={entry} active={category === entry} onClick={() => setCategory(entry)}>
                  {entry === "All"
                    ? t("cat.all")
                    : entry === "Beverages"
                      ? t("cat.beverages")
                      : entry === "Fasting"
                        ? t("cat.fasting")
                        : t("cat.regular")}
                </Chip>
              ))}
            </div>
            <div className="mt-4 grid gap-3">
              {items.length === 0 ? (
                <EmptyState title={t("rest.empty")} body={t("rest.emptyBody")} />
              ) : (
                items.map((item) => (
                  <MenuRow
                    key={item.id}
                    item={item}
                    likes={item.likes}
                    href={`/customer/items/${item.id}`}
                    onAdd={() => void add(item)}
                    onLike={() => void like(item)}
                  />
                ))
              )}
            </div>
            {(hotel.roomCount ?? 0) > 0 || (rooms ?? []).length > 0 ? (
              <>
                <h2 className="mt-8 mb-3 text-lg font-bold">{t("book.room")}</h2>
                <BookRoomForm
                  rooms={(rooms ?? []).filter((room) => roomIsBookable(room))}
                  onBooked={() => {
                    void reloadRooms();
                    router.push("/customer/bookings");
                  }}
                />
              </>
            ) : null}
          </section>
        ) : null}
      </div>
      {cartCount > 0 ? (
        <Link
          href="/customer/cart"
          className="fixed right-4 z-10 grid h-12 w-12 place-items-center rounded-md bg-header text-header-ink shadow-card sm:h-14 sm:w-14"
          style={{ bottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
          aria-label="Open cart"
        >
          <span className="relative">
            <ShoppingCart />
            <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-pill bg-badge px-1 text-[10px] font-bold text-white">
              {cartCount}
            </span>
          </span>
        </Link>
      ) : null}
    </div>
  );
}

function RestaurantAbout({ hotel }: { hotel: Hotel }) {
  const { t, locale } = useApp();
  const description = pickLocalized(locale, hotel.description, hotel.descriptionAm, hotel.descriptionOm);
  const services = [
    hotel.acceptsDelivery !== false ? t("checkout.delivery") : null,
    hotel.acceptsPickup !== false ? t("type.pickup") : null,
    hotel.acceptsDineIn !== false ? t("type.dine-in") : null,
  ].filter((label): label is string => Boolean(label));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{t("rest.about")}</h2>
        <p className="mt-2 text-sm leading-relaxed">{description || t("rest.noDescription")}</p>
      </div>
      {services.length ? (
        <div>
          <h3 className="text-sm font-semibold">{t("rest.services")}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {services.map((label) => (
              <span key={label} className="rounded-full bg-surface-muted px-3 py-1.5 text-sm">
                {label}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function BookRoomForm({ rooms, onBooked }: { rooms: Room[]; onBooked: () => void }) {
  const { t } = useApp();
  const toast = useToast();
  const { data: pay } = useQuery<{ methods: PaymentMethod[] }>("/api/payments");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [bookingOpen, setBookingOpen] = useState(false);
  const [stay, setStay] = useState({ checkIn: "", checkOut: "" });
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const methods = pay?.methods?.length ? pay.methods : (["cash"] as PaymentMethod[]);
  const selected = rooms.find((room) => room.id === roomId);

  useEffect(() => {
    if (roomId && !rooms.some((room) => room.id === roomId)) {
      setRoomId("");
      setBookingOpen(false);
    }
  }, [rooms, roomId]);

  function pickRoom(id: string) {
    setRoomId(id);
    setStay({ checkIn: "", checkOut: "" });
    setError(null);
    setBookingOpen(true);
  }

  async function submit() {
    if (!selected) return;
    setError(null);
    if (!stayIsOpen(stay.checkIn, stay.checkOut, selected.bookedRanges ?? [])) {
      setError(t("book.overlap"));
      return;
    }
    setBusy(true);
    try {
      const booking = await api<Booking>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          roomId: selected.id,
          checkIn: stay.checkIn,
          checkOut: stay.checkOut,
          paymentMethod: method,
        }),
      });
      toast(
        `${t("book.booked")} · ${t(`pay.${booking.paymentMethod ?? method}` as MsgKey)} · ${t(`pay.${booking.paymentStatus ?? "unpaid"}` as MsgKey)}`,
      );
      setBookingOpen(false);
      onBooked();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Booking failed";
      setError(isMsgKey(message) ? t(message) : message);
    } finally {
      setBusy(false);
    }
  }

  if (rooms.length === 0) {
    return <EmptyState title={t("book.none")} body={t("rest.emptyBody")} />;
  }

  return (
    <div>
      <p className="mb-3 text-sm text-muted">{t("book.tapRoom")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {rooms.map((room) => {
          const nextOpen = firstOpenNight(blockedNights(room.bookedRanges ?? []), todayStamp());
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => pickRoom(room.id)}
              className="overflow-hidden rounded-lg border border-line bg-surface text-left shadow-card transition-colors hover:border-header"
            >
              {room.image ? (
                <img src={room.image} alt="" className="h-36 w-full object-cover" />
              ) : (
                <div className="grid h-28 place-items-center bg-surface-muted text-sm text-muted">{t("hotel.photo")}</div>
              )}
              <div className="p-3">
                <p className="font-semibold">{room.type}</p>
                <p className="text-sm text-muted">
                  {t("nav.rooms")} {room.number} · {room.capacity} {t("hotel.guests").toLowerCase()}
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {t("hotel.nightlyRate")} · ETB {room.price.toFixed(2)}
                </p>
                {nextOpen && nextOpen > todayStamp() ? (
                  <p className="mt-1 text-xs text-muted">{t("book.availableFrom", { date: nextOpen })}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted">{t("status.available")}</p>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <Modal
        open={bookingOpen && Boolean(selected)}
        title={t("book.pickDates")}
        onClose={() => setBookingOpen(false)}
        wide
        footer={
          <Button
            className="w-full"
            disabled={busy || !selected || !stayIsOpen(stay.checkIn, stay.checkOut, selected?.bookedRanges ?? [])}
            onClick={() => void submit()}
          >
            {t("book.submit")}
          </Button>
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex gap-3">
              {selected.image ? (
                <img src={selected.image} alt="" className="h-20 w-24 rounded-md object-cover" />
              ) : null}
              <div>
                <p className="font-semibold">{selected.type}</p>
                <p className="text-sm text-muted">
                  {t("nav.rooms")} {selected.number} · {selected.capacity} {t("hotel.guests").toLowerCase()}
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {t("hotel.nightlyRate")} · ETB {selected.price.toFixed(2)}
                </p>
              </div>
            </div>
            <StayDatePicker
              key={selected.id}
              roomId={selected.id}
              ranges={selected.bookedRanges ?? []}
              enabled
              onStay={(checkIn, checkOut) => setStay({ checkIn, checkOut })}
            />
            <div>
              <p className="mb-2 text-sm font-medium">{t("checkout.payHow")}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {methods.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMethod(id)}
                    className={`rounded-md border px-4 py-3 text-left text-sm font-medium ${
                      method === id ? "border-header bg-header text-header-ink" : "border-line"
                    }`}
                  >
                    {id === "cash" ? t("book.payHotel") : t(`checkout.${id}` as "checkout.cash")}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted">{method === "cash" ? t("book.payHotel") : t("checkout.digitalHint")}</p>
            </div>
            {error ? <p className="text-sm text-badge">{error}</p> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
