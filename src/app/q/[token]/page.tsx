"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { useApp, useQuery } from "@/lib/store";
import type { DiningTable, Hotel } from "@/lib/types";

type Lookup = { table: DiningTable; hotel: Hotel & { comingSoon?: boolean; acceptsDineIn?: boolean } };

export default function QrTablePage() {
  const params = useParams<{ token: string }>();
  const { user, t } = useApp();
  const { data, error, loading } = useQuery<Lookup>(`/api/tables?token=${params.token}`);

  if (loading && !data) {
    return (
      <>
        <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
          <AppHeader title={t("qr.title")} />
        </div>
        <EmptyState title={t("auth.loading")} body="" />
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
          <AppHeader title={t("qr.title")} />
        </div>
        <EmptyState title={t("table.invalid")} body={t("qr.body")} />
      </>
    );
  }

  const table = data.table;
  const place = data.hotel;
  function sit() {
    sessionStorage.setItem(
      "lux_table",
      JSON.stringify({ token: table.token, label: table.label, hotelId: place.id }),
    );
  }

  const href = `/customer/restaurants/${place.id}?table=${table.token}`;

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("qr.title")} subtitle={place.name} brand />
      </div>
      <Card padded={false}>
        {place.image ? <img src={place.image} alt="" className="h-48 w-full object-cover" /> : null}
        <div className="p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{t("qr.title")}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">{t("qr.welcome", { name: place.name })}</h2>
        <p className="mt-3 text-lg font-medium">{table.label}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t("qr.body")}</p>
        {user ? (
          <Link href={href} onClick={sit}>
            <Button className="mt-6 w-full" size="lg">
              {t("qr.order")}
            </Button>
          </Link>
        ) : (
          <Link href={`/?next=/q/${data.table.token}`}>
            <Button className="mt-6 w-full" size="lg">
              {t("qr.signIn")}
            </Button>
          </Link>
        )}
        </div>
      </Card>
    </>
  );
}
