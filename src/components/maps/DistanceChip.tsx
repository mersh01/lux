"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { areaLabel, fetchDrivingRoute, formatKm, hasCoords, type LatLng } from "@/lib/geo";
import { useApp } from "@/lib/store";

export function DistanceChip({
  to,
  area,
  onClick,
}: {
  to?: LatLng | null;
  area?: string | null;
  onClick?: () => void;
}) {
  const { coords, requestLocation, t } = useApp();
  const [label, setLabel] = useState<string | null>(null);
  const place = areaLabel(area);

  useEffect(() => {
    if (!hasCoords(to) || !hasCoords(coords)) {
      setLabel(null);
      return;
    }
    let live = true;
    fetchDrivingRoute(coords, to)
      .then((route) => {
        if (live) setLabel(`${formatKm(route.km)} · ${route.minutes} ${t("map.min")}`);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [coords?.lat, coords?.lng, to?.lat, to?.lng, t]);

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!hasCoords(coords)) void requestLocation();
        onClick?.();
      }}
      className="inline-flex max-w-full items-start gap-1 text-left text-sm font-medium text-ink"
    >
      <MapPin size={14} className="mt-0.5 shrink-0 text-primary" />
      <span className="min-w-0 leading-tight">
        {place ? <span className="block text-xs font-semibold">{place}</span> : null}
        <span className="block text-xs text-muted">
          {label ?? (hasCoords(coords) ? t("map.route") : t("map.allowLocation"))}
        </span>
      </span>
    </button>
  );
}
