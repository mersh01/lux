"use client";

import { useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { DistanceChip } from "@/components/maps/DistanceChip";
import { MapModal } from "@/components/maps/MapModal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Order } from "@/lib/types";

export default function DeliveryActivePage() {
  const { refresh, locale, t, requestLocation } = useApp();
  const { data: active, reload } = useQuery<Order[]>("/api/orders?active=1");
  const current = active ?? [];
  const [mapOrder, setMapOrder] = useState<Order | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("delivery.active")} />
      </div>
      {error ? <p className="mb-3 text-sm font-medium text-primary">{error}</p> : null}
      {current.length === 0 ? (
        <EmptyState
          title={t("delivery.nothing")}
          body={t("delivery.nothingBody")}
          action={
            <Link href="/delivery">
              <Button variant="secondary">{t("delivery.jobs")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3">
          {current.map((order) => (
            <Card key={order.id}>
              <div className="flex items-start justify-between">
                <p className="font-bold">#{order.number}</p>
                <StatusBadge status={order.status} />
              </div>
              <p className="mt-2">
                {pickLocalized(locale, order.hotelName ?? "", order.hotelNameAm, order.hotelNameOm)}
              </p>
              <div className="mt-2 space-y-1">
                <DistanceChip
                  to={order.hotelLat && order.hotelLng ? { lat: order.hotelLat, lng: order.hotelLng } : null}
                  area={order.hotelAddress}
                  onClick={() => setMapOrder(order)}
                />
                <p className="text-xs text-muted">
                  {t("delivery.dropoff")}: {order.address || t("address.unset")}
                </p>
              </div>
              <ul className="mt-3 text-sm">
                {order.items.map((line) => (
                  <li key={line.menuItemId}>
                    {line.quantity}× {pickLocalized(locale, line.name, line.nameAm, line.nameOm)}
                  </li>
                ))}
              </ul>
              <Button className="mt-3 w-full" variant="secondary" onClick={() => setMapOrder(order)}>
                {t("map.navigate")}
              </Button>
              {order.paymentMethod === "cash" && order.paymentStatus !== "paid" ? (
                <p className="mt-2 text-sm text-warning">{t("pay.collect")}</p>
              ) : null}
              <Button
                className="mt-2 w-full"
                size="lg"
                disabled={busyId === order.id}
                onClick={async () => {
                  setError("");
                  setBusyId(order.id);
                  try {
                    const point = await requestLocation();
                    if (!point) throw new Error(t("delivery.needLocation"));
                    await api(`/api/orders/${order.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ status: "completed", lat: point.lat, lng: point.lng }),
                    });
                    await reload();
                    await refresh();
                  } catch (err) {
                    setError(errorText(err, t));
                  } finally {
                    setBusyId(null);
                  }
                }}
              >
                {t("delivery.done")}
              </Button>
            </Card>
          ))}
        </div>
      )}
      <MapModal
        open={Boolean(mapOrder)}
        onClose={() => setMapOrder(null)}
        title={t("map.dropoff")}
        destination={{
          lat: mapOrder?.dropoffLat || mapOrder?.hotelLat || 0,
          lng: mapOrder?.dropoffLng || mapOrder?.hotelLng || 0,
          label: mapOrder?.address || t("map.dropoff"),
        }}
      />
    </>
  );
}
