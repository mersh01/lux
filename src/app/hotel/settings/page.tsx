"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { FeatureSettings } from "@/components/hotel/FeatureSettings";
import { useApp } from "@/lib/store";

export default function HotelSettingsPage() {
  const { t } = useApp();
  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("features.title")} />
      </div>
      <FeatureSettings />
    </>
  );
}
