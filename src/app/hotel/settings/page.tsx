"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { RestaurantOpsSettings } from "@/components/hotel/RestaurantOpsSettings";
import { Card } from "@/components/ui/Primitives";
import { FEATURE_LABELS, type Feature } from "@/lib/features";
import { useApp, useQuery } from "@/lib/store";

type FeaturesResponse = {
  enabledFeatures: Feature[];
};

export default function HotelSettingsPage() {
  const { locale, t } = useApp();
  const { data } = useQuery<FeaturesResponse>("/api/hotels/features");

  const label = (feature: Feature) => {
    const row = FEATURE_LABELS[feature];
    if (locale === "am") return row.am;
    if (locale === "om") return row.om;
    return row.en;
  };

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.settings")} />
      </div>
      <RestaurantOpsSettings />
      <Card>
        <h2 className="text-lg font-semibold tracking-tight">{t("features.title")}</h2>
        <p className="mt-1 text-sm text-muted">{t("features.ownerHelp")}</p>
        {data?.enabledFeatures?.length ? (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {data.enabledFeatures.map((feature) => (
              <li
                key={feature}
                className="rounded-md border border-line px-3 py-2.5 text-sm"
              >
                <span className="font-medium">{label(feature)}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  {FEATURE_LABELS[feature].description}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">…</p>
        )}
      </Card>
    </>
  );
}
