"use client";

import Link from "next/link";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Skeleton, StatusBadge } from "@/components/ui/Primitives";
import { formatMoney } from "@/lib/format";
import type { MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Booking } from "@/lib/types";

export default function CustomerBookingsPage() {
  const { t } = useApp();
  const { data: platform } = useQuery<{ enableHotels?: boolean }>("/api/settings");
  const hotelsOn = platform?.enableHotels !== false;
  const { data: bookings, loading } = useQuery<Booking[]>(hotelsOn ? "/api/bookings" : null);

  if (platform && !hotelsOn) {
    return (
      <>
        <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
          <AppHeader title={t("bookings.title")} />
        </div>
        <EmptyState
          title={t("settings.hotelsOff")}
          body={t("settings.hotelsOffBody")}
          action={
            <Link href="/customer">
              <Button>{t("nav.home")}</Button>
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={t("bookings.title")} />
      </div>
      {loading && !bookings ? (
        <div className="grid gap-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : !bookings?.length ? (
        <EmptyState
          title={t("bookings.empty")}
          body={t("bookings.emptyBody")}
          action={
            <Link href="/customer?view=hotels">
              <Button>{t("bookings.explore")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {bookings.map((booking) => (
            <Card key={booking.id} padded={false}>
              {booking.roomImage ? (
                <img src={booking.roomImage} alt="" className="h-40 w-full object-cover" />
              ) : (
                <div className="grid h-24 place-items-center bg-surface-muted text-sm text-muted">{t("hotel.photo")}</div>
              )}
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold tracking-tight">
                      {booking.roomType || t("nav.rooms")} {booking.roomNumber ? `· ${booking.roomNumber}` : ""}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {booking.checkIn} → {booking.checkOut} · {t("book.nights", { n: booking.nights })}
                    </p>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
                <p className="mt-3 text-sm font-semibold">{formatMoney(booking.total)}</p>
                <p className="mt-1 text-sm">
                  {booking.paymentMethod === "cash"
                    ? t("book.payHotel")
                    : t(`pay.${booking.paymentMethod ?? "cash"}` as MsgKey)}{" "}
                  · {t(`pay.${booking.paymentStatus ?? "unpaid"}` as MsgKey)}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
