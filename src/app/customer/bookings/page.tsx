"use client";

import Link from "next/link";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Skeleton, StatusBadge } from "@/components/ui/Primitives";
import { formatMoney } from "@/lib/format";
import { useApp, useQuery } from "@/lib/store";
import type { Booking } from "@/lib/types";

export default function CustomerBookingsPage() {
  const { t } = useApp();
  const { data: bookings, loading } = useQuery<Booking[]>("/api/bookings");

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
            <Card key={booking.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold tracking-tight">
                    {t("nav.rooms")} {booking.roomNumber}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {booking.checkIn} → {booking.checkOut} · {booking.nights} {t("book.checkOut").toLowerCase()}
                  </p>
                </div>
                <StatusBadge status={booking.status} />
              </div>
              <p className="mt-3 text-sm font-semibold">{formatMoney(booking.total)}</p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
