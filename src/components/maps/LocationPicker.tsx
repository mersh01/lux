"use client";

import { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Fields";
import { fetchPlaceLabel, hasCoords, type LatLng } from "@/lib/geo";
import { GINNIR } from "@/lib/ginnir";
import { useApp } from "@/lib/store";

export type PlacePin = LatLng & { address: string };

function clearLeaflet(el: HTMLElement) {
  const node = el as HTMLElement & { _leaflet_id?: number };
  if (node._leaflet_id) {
    node._leaflet_id = undefined;
    el.innerHTML = "";
  }
}

export function LocationPicker({
  value,
  onChange,
  required = true,
  start = GINNIR,
  startZoom = 14,
}: {
  value: Partial<PlacePin>;
  onChange: (next: PlacePin) => void;
  required?: boolean;
  start?: LatLng;
  startZoom?: number;
}) {
  const { t } = useApp();
  const shellEl = useRef<HTMLDivElement>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").CircleMarker | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  valueRef.current = value;
  onChangeRef.current = onChange;
  const pinned = hasCoords(value);

  useEffect(() => {
    const host = mapEl.current;
    if (!host) return;
    let cancelled = false;
    let resizeObs: ResizeObserver | null = null;
    const timers: number[] = [];

    function refresh() {
      const map = mapRef.current;
      if (!map) return;
      map.invalidateSize({ animate: false });
    }

    async function setup() {
      try {
        const L = (await import("leaflet")).default;
        if (cancelled || !mapEl.current) return;
        clearLeaflet(mapEl.current);
        const origin = hasCoords(valueRef.current)
          ? { lat: valueRef.current.lat!, lng: valueRef.current.lng! }
          : start;
        const map = L.map(mapEl.current, {
          zoomControl: true,
          attributionControl: true,
        }).setView([origin.lat, origin.lng], startZoom);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 19,
        }).addTo(map);
        mapRef.current = map;
        if (hasCoords(valueRef.current)) {
          markerRef.current = L.circleMarker([valueRef.current.lat!, valueRef.current.lng!], {
            radius: 10,
            color: "#1c1917",
            fillColor: "#b8860b",
            fillOpacity: 1,
          }).addTo(map);
        }
        map.on("click", (event) => {
          void applyPoint({ lat: event.latlng.lat, lng: event.latlng.lng });
        });
        timers.push(
          window.setTimeout(refresh, 0),
          window.setTimeout(refresh, 100),
          window.setTimeout(refresh, 400),
        );
        requestAnimationFrame(refresh);
        window.addEventListener("resize", refresh);
        if (shellEl.current && typeof ResizeObserver !== "undefined") {
          resizeObs = new ResizeObserver(() => refresh());
          resizeObs.observe(shellEl.current);
        }
      } catch {
        /* keep empty shell; picker still allows address + geolocation */
      }
    }

    void setup();
    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
      window.removeEventListener("resize", refresh);
      resizeObs?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      if (mapEl.current) clearLeaflet(mapEl.current);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCoords(value)) return;
    void import("leaflet").then(({ default: L }) => {
      if (markerRef.current) markerRef.current.setLatLng([value.lat!, value.lng!]);
      else {
        markerRef.current = L.circleMarker([value.lat!, value.lng!], {
          radius: 10,
          color: "#1c1917",
          fillColor: "#b8860b",
          fillOpacity: 1,
        }).addTo(map);
      }
      map.setView([value.lat!, value.lng!], Math.max(map.getZoom(), 14));
      map.invalidateSize({ animate: false });
    });
  }, [value.lat, value.lng]);

  async function applyPoint(point: LatLng, address?: string) {
    const map = mapRef.current;
    if (map) {
      const L = (await import("leaflet")).default;
      if (markerRef.current) markerRef.current.setLatLng([point.lat, point.lng]);
      else {
        markerRef.current = L.circleMarker([point.lat, point.lng], {
          radius: 10,
          color: "#1c1917",
          fillColor: "#b8860b",
          fillOpacity: 1,
        }).addTo(map);
      }
      map.setView([point.lat, point.lng], Math.max(map.getZoom(), 15));
      map.invalidateSize({ animate: false });
    }
    const label = address ?? (await fetchPlaceLabel(point)) ?? valueRef.current.address ?? GINNIR.address;
    onChangeRef.current({ lat: point.lat, lng: point.lng, address: label });
  }

  async function useCurrent() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void applyPoint({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-2 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{t("map.pickLocation")}</p>
        <Button type="button" size="sm" variant="secondary" icon={MapPin} onClick={() => void useCurrent()}>
          {t("map.useCurrent")}
        </Button>
      </div>
      <p className="text-sm text-muted">{pinned ? t("map.selected") : t("map.tapMap")}</p>
      <div
        ref={shellEl}
        className="relative z-0 h-52 w-full min-w-0 max-w-full overflow-hidden rounded-md border border-line bg-surface-muted sm:h-60 md:h-64"
      >
        <div ref={mapEl} className="h-full w-full" />
      </div>
      <Field
        label={t("checkout.address")}
        value={value.address ?? ""}
        required={required}
        onChange={(event) => {
          if (!hasCoords(value)) return;
          onChange({ lat: value.lat!, lng: value.lng!, address: event.target.value });
        }}
      />
    </div>
  );
}
