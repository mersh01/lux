"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import {
  ALL_FEATURES,
  CORE_FEATURES,
  FEATURE_LABELS,
  type Feature,
} from "@/lib/features";
import { useApp } from "@/lib/store";

type FeaturesResponse = {
  enabledFeatures: Feature[];
  assignmentMode: string;
  allFeatures?: Feature[];
  coreFeatures?: Feature[];
};

export function FeatureSettings({ hotelId }: { hotelId?: string }) {
  const { t, locale } = useApp();
  const [enabled, setEnabled] = useState<Feature[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const qs = hotelId ? `?hotelId=${encodeURIComponent(hotelId)}` : "";

  useEffect(() => {
    let cancelled = false;
    void api<FeaturesResponse>(`/api/hotels/features${qs}`)
      .then((data) => {
        if (!cancelled) setEnabled(data.enabledFeatures);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, t));
      });
    return () => {
      cancelled = true;
    };
  }, [qs, t]);

  function toggle(feature: Feature) {
    if (CORE_FEATURES.includes(feature) || !enabled) return;
    setEnabled((prev) => {
      if (!prev) return prev;
      return prev.includes(feature) ? prev.filter((f) => f !== feature) : [...prev, feature];
    });
    setSaved(false);
  }

  async function save() {
    if (!enabled) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const data = await api<FeaturesResponse>("/api/hotels/features", {
        method: "PATCH",
        body: JSON.stringify({
          hotelId,
          enabledFeatures: enabled,
        }),
      });
      setEnabled(data.enabledFeatures);
      setSaved(true);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  const label = (feature: Feature) => {
    const row = FEATURE_LABELS[feature];
    if (locale === "am") return row.am;
    if (locale === "om") return row.om;
    return row.en;
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold tracking-tight">{t("features.title")}</h2>
      <p className="mt-1 text-sm text-muted">{t("features.help")}</p>
      {enabled ? (
        <div className="mt-4 grid gap-2">
          {ALL_FEATURES.map((feature) => {
            const core = CORE_FEATURES.includes(feature);
            const on = enabled.includes(feature);
            return (
              <label
                key={feature}
                className={`flex items-start gap-3 rounded-md border border-line px-3 py-2.5 text-sm ${
                  core ? "opacity-70" : "cursor-pointer hover:bg-surface-2"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={on}
                  disabled={core || busy}
                  onChange={() => toggle(feature)}
                />
                <span className="min-w-0">
                  <span className="font-medium">{label(feature)}</span>
                  <span className="mt-0.5 block text-xs text-muted">{FEATURE_LABELS[feature].description}</span>
                  {core ? <span className="mt-0.5 block text-[11px] text-muted">{t("features.core")}</span> : null}
                </span>
              </label>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">…</p>
      )}
      {error ? <p className="mt-3 text-sm text-badge">{error}</p> : null}
      {saved ? <p className="mt-3 text-sm text-muted">{t("features.saved")}</p> : null}
      <Button type="button" className="mt-4" disabled={!enabled || busy} onClick={() => void save()}>
        {t("features.save")}
      </Button>
    </Card>
  );
}
