"use client";

import Link from "next/link";
import { AppHeader } from "@/components/layout/AppShell";
import { Card, StatCard, StatusBadge, EmptyState } from "@/components/ui/Primitives";
import { formatMoney } from "@/lib/format";
import { useApp, useQuery } from "@/lib/store";
import type { Order } from "@/lib/types";

type AdminStats = {
  hotels: number;
  users: number;
  liveOrders: number;
  gmv: number;
  occupied: number;
  rooms: number;
  recentOrders: Order[];
};

export default function AdminHomePage() {
  const { t } = useApp();
  const { data: stats } = useQuery<AdminStats>("/api/stats");

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("admin.title")} subtitle={t("admin.network")} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("nav.hotels")} value={String(stats?.hotels ?? 0)} />
        <StatCard label={t("nav.users")} value={String(stats?.users ?? 0)} />
        <StatCard label={t("nav.orders")} value={String(stats?.liveOrders ?? 0)} />
        <StatCard label="GMV" value={formatMoney(stats?.gmv ?? 0)} />
      </div>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/admin/reviews" className="font-semibold text-primary">
          {t("nav.reviews")}
        </Link>
        <Link href="/admin/settings" className="font-semibold text-primary">
          {t("settings.title")}
        </Link>
      </p>
      {!stats?.hotels && !stats?.users ? (
        <div className="mt-6">
          <EmptyState title={t("home.noHotels")} body={t("home.noHotelsBody")} />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="font-bold">{t("hotel.roomsOccupied")}</h2>
            <p className="mt-2 text-sm text-muted">
              {stats?.occupied ?? 0}/{stats?.rooms ?? 0}
            </p>
          </Card>
          <Card>
            <h2 className="font-bold">{t("hotel.liveOrders")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(stats?.recentOrders ?? []).map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3">
                  <span>#{order.number}</span>
                  <StatusBadge status={order.status} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
