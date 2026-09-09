"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { Card, StatCard } from "@/components/ui/Primitives";
import { formatMoney } from "@/lib/format";
import { useApp, useQuery } from "@/lib/store";
import type { Order } from "@/lib/types";

type Earnings = { completed: number; payout: number; orders: Order[] };

export default function DeliveryEarningsPage() {
  const { t } = useApp();
  const { data } = useQuery<Earnings>("/api/stats");

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("delivery.earnings")} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard label={t("delivery.done")} value={String(data?.completed ?? 0)} />
        <StatCard label={t("delivery.earnings")} value={formatMoney(data?.payout ?? 0)} />
      </div>
      <div className="mt-4 space-y-3">
        {(data?.orders ?? []).map((order) => (
          <Card key={order.id} className="flex items-center justify-between">
            <span>Order #{order.number}</span>
            <span className="font-semibold text-success">{formatMoney(order.riderPay ?? 0)}</span>
          </Card>
        ))}
      </div>
    </>
  );
}
