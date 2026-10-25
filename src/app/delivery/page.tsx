"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { DistanceChip } from "@/components/maps/DistanceChip";
import { MapModal } from "@/components/maps/MapModal";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Order } from "@/lib/types";

export default function DeliveryJobsPage() {
  const { refresh, locale, t, coords, requestLocation, locating, locationError } = useApp();
  const query = new URLSearchParams({ unassigned: "1" });
  if (coords) {
    query.set("lat", String(coords.lat));
    query.set("lng", String(coords.lng));
  }
  const { data: jobs, reload } = useQuery<Order[]>(`/api/orders?${query.toString()}`);
  const [mapOrder, setMapOrder] = useState<Order | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function claim(order: Order) {
    setError("");
    setBusyId(order.id);
    try {
      const point = coords ?? (await requestLocation());
      await api(`/api/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ claim: true, lat: point?.lat, lng: point?.lng }),
      });
      await reload();
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(isMsgKey(message) ? t(message) : message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("delivery.jobs")} subtitle={t("delivery.ready")} />
      </div>
      {error ? <p className="mb-3 text-sm font-medium text-primary">{error}</p> : null}
      {!coords ? (
        <Card className="mb-3">
          <p className="text-sm text-muted">{t("delivery.needLocation")}</p>
          {locationError ? <p className="mt-2 text-sm text-primary">{t(locationError)}</p> : null}
          <Button className="mt-3" variant="secondary" disabled={locating} onClick={() => void requestLocation()}>
            {locating ? t("auth.loading") : t("home.needGps")}
          </Button>
        </Card>
      ) : null}
      {!jobs?.length ? (
        <EmptyState title={t("delivery.none")} body={t("delivery.nothingBody")} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {jobs.map((order) => (
            <Card key={order.id}>
              <p className="font-bold">
                #{order.number} · {pickLocalized(locale, order.hotelName ?? "", order.hotelNameAm, order.hotelNameOm)}
              </p>
              <div className="mt-2">
                <DistanceChip
                  to={order.hotelLat && order.hotelLng ? { lat: order.hotelLat, lng: order.hotelLng } : null}
                  area={order.hotelAddress}
                  onClick={() => setMapOrder(order)}
                />
              </div>
              <p className="mt-2 text-xs text-muted">
                {t("delivery.dropoff")}: {order.address || t("address.unset")}
              </p>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-muted">{t("delivery.earnings")}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">{formatMoney(order.riderPay ?? 0)}</p>
              <Button className="mt-4 w-full" variant="secondary" onClick={() => setMapOrder(order)}>
                {t("map.navigate")}
              </Button>
              <Button className="mt-2 w-full" size="lg" disabled={busyId === order.id} onClick={() => void claim(order)}>
                {t("delivery.accept")}
              </Button>
            </Card>
          ))}
        </div>
      )}
      <MapModal
        open={Boolean(mapOrder)}
        onClose={() => setMapOrder(null)}
        title={t("delivery.pickup")}
        destination={{
          lat: mapOrder?.hotelLat || mapOrder?.dropoffLat || 0,
          lng: mapOrder?.hotelLng || mapOrder?.dropoffLng || 0,
          label:
            pickLocalized(locale, mapOrder?.hotelName ?? "", mapOrder?.hotelNameAm, mapOrder?.hotelNameOm) ||
            t("map.restaurant"),
        }}
      />
    </>
  );
}
