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
            {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
            <Button className="md:col-span-2">{t("settings.save")}</Button>
          </form>
        ) : null}
      </Card>
    </>
  );
}
