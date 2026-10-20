"use client";

import { useState } from "react";
import { LocationPicker, type PlacePin } from "@/components/maps/LocationPicker";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Primitives";
import { hasCoords } from "@/lib/geo";
import { useApp } from "@/lib/store";

export function LocationGate() {
  const { t, locating, locationError, requestLocation, applyLiveLocation } = useApp();
  const [mapOpen, setMapOpen] = useState(false);
  const [pin, setPin] = useState<Partial<PlacePin>>({});
  const [busy, setBusy] = useState(false);
  const ready = hasCoords(pin);

  async function confirmPin() {
    if (!hasCoords(pin)) return;
    setBusy(true);
    try {
      await applyLiveLocation({ lat: pin.lat!, lng: pin.lng! }, pin.address);
      setMapOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <EmptyState
        title={locating ? t("home.locating") : t("home.needGps")}
        body={locationError ? t(locationError) : t("home.needGpsBody")}
        action={
          locating ? undefined : (
            <div className="flex flex-col items-center gap-2">
              <Button type="button" onClick={() => void requestLocation()}>
                {t("home.tryLocation")}
              </Button>
              <button
                type="button"
                className="text-sm font-semibold text-primary"
                onClick={() => {
                  setPin({});
                  setMapOpen(true);
                }}
              >
                {t("home.setOnMap")}
              </button>
            </div>
          )
        }
      />
      {mapOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 sm:place-items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("home.setOnMap")}
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-lg bg-surface p-4 shadow-card"
          >
            <p className="text-lg font-semibold">{t("home.setOnMap")}</p>
            <p className="mt-1 text-sm text-muted">{t("home.setOnMapBody")}</p>
            <div className="mt-3 min-w-0">
              <LocationPicker value={pin} start={{ lat: 9.03, lng: 38.74 }} startZoom={6} onChange={setPin} />
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button className="w-full" disabled={!ready || busy} onClick={() => void confirmPin()}>
                {t("map.confirm")}
              </Button>
              <Button
                className="w-full"
                variant="secondary"
                onClick={() => {
                  setMapOpen(false);
                  setPin({});
                }}
              >
                {t("ui.close")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
