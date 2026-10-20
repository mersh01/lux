"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { StatCard, Card, StatusBadge, EmptyState } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { LocationPicker, type PlacePin } from "@/components/maps/LocationPicker";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { hasCoords } from "@/lib/geo";
import { AccessGate } from "@/components/hotel/AccessGate";
import { formatMoney } from "@/lib/format";
import { pickLocalized } from "@/lib/i18n";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { hasPerm, type HotelModule } from "@/lib/permissions";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, Order, Room } from "@/lib/types";

const FALLBACK_PAGES: { module: HotelModule; href: string }[] = [
  { module: "orders", href: "/hotel/orders" },
  { module: "kitchen", href: "/hotel/orders?view=kitchen" },
  { module: "menu", href: "/hotel/menu" },
  { module: "rooms", href: "/hotel/rooms" },
  { module: "tables", href: "/hotel/tables" },
  { module: "waiter", href: "/hotel/waiter" },
  { module: "inventory", href: "/hotel/inventory" },
];

type HotelStats = {
  hotel: Hotel | null;
  openTickets: number;
  revenue: number;
  occupied: number;
  rooms: number;
  bookings: number;
  recentOrders: Order[];
};

export default function HotelDashboardPage() {
  const { user, locale, t } = useApp();
  const router = useRouter();
  const { data: stats, reload } = useQuery<HotelStats>("/api/stats");
  const { data: rooms } = useQuery<Room[]>("/api/rooms");
  const hotel = stats?.hotel;
  const hasRooms = (stats?.rooms ?? 0) > 0;

  useEffect(() => {
    if (!user || user.role !== "hotel_staff") return;
    if (hasPerm(user, "dashboard", "read")) return;
    const next = FALLBACK_PAGES.find((page) => hasPerm(user, page.module, "read"));
    router.replace(next?.href ?? "/hotel/profile");
  }, [user, router]);

  return (
    <AccessGate module="dashboard">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader
          title={hotel ? pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm) : t("hotel.desk")}
          subtitle={user?.role === "hotel_owner" ? t("hotel.ownerConsole") : t("hotel.staffConsole")}
        />
      </div>
      {!hotel ? (
        <EmptyState title={t("hotel.noHotel")} body={t("hotel.noHotelBody")} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t("hotel.openTickets")} value={String(stats?.openTickets ?? 0)} />
            <StatCard label={t("hotel.kitchenRevenue")} value={formatMoney(stats?.revenue ?? 0)} />
            {hasRooms ? (
              <>
                <StatCard label={t("hotel.roomsOccupied")} value={`${stats?.occupied ?? 0}/${stats?.rooms ?? 0}`} />
                <StatCard label={t("hotel.bookings")} value={String(stats?.bookings ?? 0)} />
              </>
            ) : null}
          </div>
          {user && (hasPerm(user, "menu", "read") || hasPerm(user, "staff", "read") || hasPerm(user, "tables", "read") || hasPerm(user, "rooms", "read")) ? (
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {hasPerm(user, "menu", "read") ? (
                <Link href="/hotel/menu" className="font-semibold text-primary">
                  {t("nav.menu")}
                </Link>
              ) : null}
              {hasPerm(user, "rooms", "read") ? (
                <Link href="/hotel/rooms" className="font-semibold text-primary">
                  {t("nav.rooms")}
                </Link>
              ) : null}
              {hasPerm(user, "staff", "read") ? (
                <Link href="/hotel/staff" className="font-semibold text-primary">
                  {t("hotel.teamRoster")}
                </Link>
              ) : null}
              {hasPerm(user, "tables", "read") ? (
                <Link href="/hotel/tables" className="font-semibold text-primary">
                  {t("hotel.tables")}
                </Link>
              ) : null}
              {hasPerm(user, "dashboard", "read") ? (
                <Link href="/hotel/reviews" className="font-semibold text-primary">
                  {t("nav.reviews")}
                </Link>
              ) : null}
            </p>
          ) : null}
          {user && hasPerm(user, "dashboard", "update") && hotel ? (
            <HotelProfile hotel={hotel} onSaved={reload} />
          ) : null}
          <div className={`mt-6 grid gap-4 ${hasRooms ? "lg:grid-cols-2" : ""}`}>
            <Card>
              <h2 className="font-bold">{t("hotel.liveOrders")}</h2>
              <ul className="mt-3 space-y-3">
                {(stats?.recentOrders ?? []).map((order) => (
                  <li key={order.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      #{order.number} · {pickLocalized(locale, order.items[0]?.name ?? "", order.items[0]?.nameAm, order.items[0]?.nameOm)}
                    </span>
                    <StatusBadge status={order.status} />
                  </li>
                ))}
              </ul>
            </Card>
            {hasRooms ? (
              <Card>
                <h2 className="font-bold">{t("hotel.roomBoard")}</h2>
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {(rooms ?? []).map((room) => (
                    <li key={room.id} className="rounded-md bg-surface-muted p-3 text-sm">
                      <p className="font-semibold">{room.number}</p>
                      <p className="text-muted">{room.type}</p>
                      <div className="mt-2">
                        <StatusBadge status={room.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>
        </>
      )}
    </AccessGate>
  );
}

function HotelProfile({ hotel, onSaved }: { hotel: Hotel; onSaved: () => Promise<unknown> }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState(hotel.image || "");
  const [place, setPlace] = useState<Partial<PlacePin>>({
    lat: hotel.lat,
    lng: hotel.lng,
    address: hotel.address,
  });
  const [error, setError] = useState<string | null>(null);

  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">{t("hotel.editPlace")}</h2>
        <Button type="button" size="sm" variant="secondary" onClick={() => setOpen((value) => !value)}>
          {open ? t("hotel.closeForm") : t("hotel.edit")}
        </Button>
      </div>
      {open ? (
        <form
          className="mt-3 grid gap-3 md:grid-cols-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setError(null);
            if (!hasCoords(place)) {
              setError(t("map.locationRequired"));
              return;
            }
            try {
              await api(`/api/hotels/${hotel.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                  name: String(form.get("name")),
                  nameAm: String(form.get("nameAm")),
                  nameOm: String(form.get("nameOm")),
                  description: String(form.get("description")),
                  descriptionAm: String(form.get("descriptionAm")),
                  descriptionOm: String(form.get("descriptionOm")),
                  address: place.address?.trim() || "",
                  lat: place.lat,
                  lng: place.lng,
                  packaging: String(form.get("packaging")),
                  kind: String(form.get("kind")),
                  image,
                }),
              });
              setOpen(false);
              await onSaved();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="name" label={t("hotel.nameEn")} defaultValue={hotel.name} required />
          <Field name="nameAm" label={t("hotel.nameAm")} defaultValue={hotel.nameAm} />
          <Field name="nameOm" label={t("hotel.nameOm")} defaultValue={hotel.nameOm} />
          <Field name="packaging" label="Packaging" defaultValue={hotel.packaging} />
          <LocationPicker value={place} onChange={setPlace} />
          <SelectField name="kind" label="Type" defaultValue={hotel.kind}>
            <option value="both">Hotel + restaurant</option>
            <option value="hotel">Hotel</option>
            <option value="restaurant">Restaurant</option>
          </SelectField>
          <div className="md:col-span-2">
            <TextAreaField name="description" label={t("hotel.descEn")} defaultValue={hotel.description} />
          </div>
          <TextAreaField name="descriptionAm" label={t("hotel.descAm")} defaultValue={hotel.descriptionAm} />
          <TextAreaField name="descriptionOm" label={t("hotel.descOm")} defaultValue={hotel.descriptionOm} />
          <div className="md:col-span-2">
            <ImageField label={t("hotel.photo")} value={image} onChange={setImage} />
          </div>
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2">{t("hotel.saveChanges")}</Button>
        </form>
      ) : null}
    </Card>
  );
}
