"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { fetchDrivingRoute, formatKm, hasCoords, type LatLng, type RouteInfo } from "@/lib/geo";
import { useApp } from "@/lib/store";

export type MapStop = LatLng & { label: string };

export function MapModal({
  open,
  onClose,
  destination,
  origin,
  title,
}: {
  open: boolean;
  onClose: () => void;
  destination: MapStop;
  origin?: MapStop | null;
  title?: string;
}) {
  const { coords, requestLocation, t } = useApp();
  const mapEl = useRef<HTMLDivElement>(null);
  const [navigating, setNavigating] = useState(false);
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const start = origin ?? (hasCoords(coords) ? { ...coords, label: t("map.you") } : null);

  useEffect(() => {
    if (!open) setNavigating(false);
  }, [open]);

  useEffect(() => {
    if (!open || !mapEl.current || !hasCoords(destination)) return;
    let cancelled = false;
    let map: import("leaflet").Map | undefined;
    let userMarker: import("leaflet").CircleMarker | undefined;
    let watchId: number | undefined;

    async function draw(from: LatLng | null) {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !mapEl.current) return;
      if (!map) {
        map = L.map(mapEl.current, { zoomControl: true }).setView([destination.lat, destination.lng], 14);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
        }).addTo(map);
        L.circleMarker([destination.lat, destination.lng], {
          radius: 10,
          color: "#1c1917",
          fillColor: "#b8860b",
          fillOpacity: 1,
        })
          .addTo(map)
          .bindPopup(destination.label);
      }
      if (from) {
        if (userMarker) userMarker.setLatLng([from.lat, from.lng]);
        else {
          userMarker = L.circleMarker([from.lat, from.lng], {
            radius: 8,
            color: "#ffffff",
            fillColor: "#1565c0",
            fillOpacity: 1,
          }).addTo(map);
        }
        const next = await fetchDrivingRoute(from, destination);
        if (cancelled) return;
        setRoute(next);
        map.eachLayer((layer) => {
          if (layer instanceof L.Polyline && !(layer instanceof L.CircleMarker)) map?.removeLayer(layer);
        });
        if (next.geometry.length) {
          L.polyline(next.geometry as [number, number][], { color: "#b8860b", weight: 5 }).addTo(map);
          map.fitBounds(L.latLngBounds([[from.lat, from.lng], [destination.lat, destination.lng]]), { padding: [40, 40] });
        }
      }
    }

    void draw(start);
    if (navigating && navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          void draw({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
        () => undefined,
        { enableHighAccuracy: true, maximumAge: 4000 },
      );
    }

    return () => {
      cancelled = true;
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      map?.remove();
    };
  }, [open, destination.lat, destination.lng, destination.label, start?.lat, start?.lng, navigating]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title ?? t("map.title")}
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {route ? `${formatKm(route.km)} · ${route.minutes} ${t("map.min")}` : t("map.route")}
          </p>
          <Button
            onClick={async () => {
              if (!start) await requestLocation();
              setNavigating((value) => !value);
            }}
          >
            {navigating ? t("map.stop") : t("map.start")}
          </Button>
        </div>
      }
    >
      {!hasCoords(destination) ? (
        <p className="text-sm text-muted">{t("map.noCoords")}</p>
      ) : (
        <div ref={mapEl} className="h-[55vh] min-h-72 w-full overflow-hidden rounded-md" />
      )}
    </Modal>
  );
}
