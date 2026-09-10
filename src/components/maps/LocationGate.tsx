"use client";

import { useState } from "react";
import { LocationPicker, type PlacePin } from "@/components/maps/LocationPicker";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Primitives";
import { useApp } from "@/lib/store";

export function LocationGate() {
  const { t, locating, locationError, requestLocation, applyLiveLocation } = useApp();
  const [mapOpen, setMapOpen] = useState(false);
  const [pin, setPin] = useState<Partial<PlacePin>>({});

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
              <button type="button" className="text-sm font-semibold text-primary" onClick={() => setMapOpen(true)}>
                {t("home.setOnMap")}
              </button>
            </div>
          )
        }
      />
      {mapOpen ? (
        <div className="fixed inset-0 z-40 grid place-items-end bg-black/50 p-4 sm:place-items-center">
          <div className="w-full max-w-lg rounded-lg bg-surface p-4 shadow-card">
            <p className="text-lg font-semibold">{t("home.setOnMap")}</p>
            <p className="mt-1 text-sm text-muted">{t("home.setOnMapBody")}</p>
            <div className="mt-3">
              <LocationPicker
                value={pin}
                start={{ lat: 9.03, lng: 38.74 }}
                startZoom={6}
                onChange={(next) => {
                  setPin(next);
                  void applyLiveLocation({ lat: next.lat, lng: next.lng }, next.address).then(() => setMapOpen(false));
                }}
              />
            </div>
            <Button className="mt-3 w-full" variant="secondary" onClick={() => setMapOpen(false)}>
              {t("ui.close")}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
