"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { isMsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import { useEffect, useState } from "react";

type Rules = {
  claimRangeKm: number;
  cityRadiusKm: number;
  riderPayMin: number;
  riderPayPercent: number;
  deliveryFeePercent: number;
  enableDelivery: boolean;
  enablePickup: boolean;
  enableDineIn: boolean;
  enableRestaurants: boolean;
  enableHotels: boolean;
  promoPricePerDay: number;
  promoMinDays: number;
  promoMaxDays: number;
};

export default function AdminSettingsPage() {
  const { t } = useApp();
  const { data, reload } = useQuery<Rules>("/api/settings");
  const [form, setForm] = useState<Rules | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("settings.title")} />
      </div>
      <Card>
        {form ? (
          <form
            className="grid gap-8"
            onSubmit={async (event) => {
              event.preventDefault();
              setError(null);
              try {
                await api("/api/settings", { method: "PATCH", body: JSON.stringify(form) });
                await reload();
              } catch (err) {
                const message = err instanceof Error ? err.message : "";
                setError(isMsgKey(message) ? t(message) : message);
              }
            }}
          >
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("settings.verticalTitle")}</h2>
              <p className="mt-1 text-sm text-muted">{t("settings.verticalHelp")}</p>
              <div className="mt-4 grid gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enableRestaurants !== false}
                    onChange={(event) => setForm({ ...form, enableRestaurants: event.target.checked })}
                  />
                  {t("settings.enableRestaurants")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enableHotels !== false}
                    onChange={(event) => setForm({ ...form, enableHotels: event.target.checked })}
                  />
                  {t("settings.enableHotels")}
                </label>
              </div>
            </section>
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("settings.fulfillTitle")}</h2>
              <p className="mt-1 text-sm text-muted">{t("settings.fulfillHelp")}</p>
              <div className="mt-4 grid gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enableDelivery}
                    onChange={(event) => setForm({ ...form, enableDelivery: event.target.checked })}
                  />
                  {t("settings.enableDelivery")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enablePickup}
                    onChange={(event) => setForm({ ...form, enablePickup: event.target.checked })}
                  />
                  {t("settings.enablePickup")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.enableDineIn}
                    onChange={(event) => setForm({ ...form, enableDineIn: event.target.checked })}
                  />
                  {t("settings.enableDineIn")}
                </label>
              </div>
            </section>
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("settings.customerFee")}</h2>
              <p className="mt-1 text-sm text-muted">{t("settings.deliveryFeeHelp")}</p>
              <div className="mt-4">
                <Field
                  type="number"
                  min={1}
                  max={50}
                  label={t("settings.deliveryFeePct")}
                  value={form.deliveryFeePercent}
                  onChange={(event) => setForm({ ...form, deliveryFeePercent: Number(event.target.value) })}
                />
              </div>
            </section>
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("settings.delivery")}</h2>
              <p className="mt-1 text-sm text-muted">{t("settings.claimHelp")}</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <Field
                  type="number"
                  min={1}
                  label={t("settings.claimRange")}
                  value={form.claimRangeKm}
                  onChange={(event) => setForm({ ...form, claimRangeKm: Number(event.target.value) })}
                />
                <Field
                  type="number"
                  min={1}
                  label={t("settings.riderMin")}
                  value={form.riderPayMin}
                  onChange={(event) => setForm({ ...form, riderPayMin: Number(event.target.value) })}
                />
                <div className="md:col-span-2">
                  <p className="mb-2 text-sm text-muted">{t("settings.payHelp")}</p>
                  <Field
                    type="number"
                    min={1}
                    label={t("settings.riderPct")}
                    value={form.riderPayPercent}
                    onChange={(event) => setForm({ ...form, riderPayPercent: Number(event.target.value) })}
                  />
                </div>
              </div>
            </section>
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("settings.platform")}</h2>
              <p className="mt-1 text-sm text-muted">{t("settings.cityHelp")}</p>
              <div className="mt-4">
                <Field
                  type="number"
                  min={1}
                  label={t("settings.cityRadius")}
                  value={form.cityRadiusKm}
                  onChange={(event) => setForm({ ...form, cityRadiusKm: Number(event.target.value) })}
                />
              </div>
            </section>
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("promo.pricingTitle")}</h2>
              <p className="mt-1 text-sm text-muted">{t("promo.pricingHelp")}</p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <Field
                  type="number"
                  min={1}
                  label={t("promo.pricePerDay")}
                  value={form.promoPricePerDay ?? 50}
                  onChange={(event) => setForm({ ...form, promoPricePerDay: Number(event.target.value) })}
                />
                <Field
                  type="number"
                  min={1}
                  label={t("promo.minDays")}
                  value={form.promoMinDays ?? 1}
                  onChange={(event) => setForm({ ...form, promoMinDays: Number(event.target.value) })}
                />
                <Field
                  type="number"
                  min={1}
                  label={t("promo.maxDays")}
                  value={form.promoMaxDays ?? 30}
                  onChange={(event) => setForm({ ...form, promoMaxDays: Number(event.target.value) })}
                />
              </div>
            </section>
            {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
            <Button className="md:col-span-2">{t("settings.save")}</Button>
          </form>
        ) : null}
      </Card>
    </>
  );
}
