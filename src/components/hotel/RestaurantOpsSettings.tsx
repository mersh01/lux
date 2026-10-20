"use client";

import { useEffect, useState } from "react";
import { OrderChannelFields } from "@/components/hotel/OrderChannelFields";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/Fields";
import { Card } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { ALL_ORDER_CHANNELS, type OrderChannel, parseOrderChannels } from "@/lib/orderChannels";
import { hasPerm } from "@/lib/permissions";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel } from "@/lib/types";

type HotelStats = { hotel: Hotel | null };

export function RestaurantOpsSettings() {
  const { user, t } = useApp();
  const { data: stats, reload } = useQuery<HotelStats>("/api/stats");
  const hotel = stats?.hotel;
  const canOps = Boolean(user && hasPerm(user, "dashboard", "update"));

  const [fleet, setFleet] = useState<"both" | "platform" | "inhouse">(hotel?.deliveryMode ?? "both");
  const [acceptsDelivery, setAcceptsDelivery] = useState(hotel?.acceptsDelivery !== false);
  const [acceptsPickup, setAcceptsPickup] = useState(hotel?.acceptsPickup !== false);
  const [acceptsDineIn, setAcceptsDineIn] = useState(hotel?.acceptsDineIn !== false);
  const [orderChannels, setOrderChannels] = useState<OrderChannel[]>(
    hotel ? parseOrderChannels(hotel.orderChannels) : [...ALL_ORDER_CHANNELS],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!hotel) return;
    setFleet(hotel.deliveryMode ?? "both");
    setAcceptsDelivery(hotel.acceptsDelivery !== false);
    setAcceptsPickup(hotel.acceptsPickup !== false);
    setAcceptsDineIn(hotel.acceptsDineIn !== false);
    setOrderChannels(parseOrderChannels(hotel.orderChannels));
  }, [hotel]);

  if (!hotel || !canOps) return null;

  return (
    <Card className="mb-4">
      <h2 className="font-bold">{t("hotel.ops")}</h2>
      <form
        className="mt-3 grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError(null);
          setSaved(false);
          try {
            await api(`/api/hotels/${hotel.id}`, {
              method: "PATCH",
              body: JSON.stringify({
                deliveryMode: fleet,
                acceptsDelivery,
                acceptsPickup,
                acceptsDineIn,
                orderChannels,
              }),
            });
            setSaved(true);
            await reload();
          } catch (err) {
            setError(errorText(err, t));
          } finally {
            setBusy(false);
          }
        }}
      >
        <SelectField
          label={t("hotel.fleet")}
          value={fleet}
          onChange={(event) => setFleet(event.target.value as "both" | "platform" | "inhouse")}
        >
          <option value="platform">{t("hotel.fleetPlatform")}</option>
          <option value="inhouse">{t("hotel.fleetInhouse")}</option>
          <option value="both">{t("hotel.fleetBoth")}</option>
        </SelectField>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={acceptsDelivery}
            onChange={(event) => setAcceptsDelivery(event.target.checked)}
          />
          {t("fulfill.delivery")}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={acceptsPickup}
            onChange={(event) => setAcceptsPickup(event.target.checked)}
          />
          {t("fulfill.pickup")}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={acceptsDineIn}
            onChange={(event) => setAcceptsDineIn(event.target.checked)}
          />
          {t("fulfill.dineIn")}
        </label>
        <OrderChannelFields value={orderChannels} onChange={setOrderChannels} />
        {error ? <p className="text-sm text-badge">{error}</p> : null}
        {saved ? <p className="text-sm text-muted">{t("profile.saved")}</p> : null}
        <Button disabled={busy}>{busy ? t("auth.loading") : t("profile.save")}</Button>
      </form>
    </Card>
  );
}
