"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, Chip, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { AccessGate } from "@/components/hotel/AccessGate";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { hasPerm } from "@/lib/permissions";
import { formatMoney, formatRelativeTime } from "@/lib/format";
import { pickLocalized, type MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Order, OrderStatus } from "@/lib/types";

const TABS: (OrderStatus | "all")[] = ["all", "pending", "preparing", "ready", "delivering", "completed", "cancelled"];

function hotelCopy(order: Order): MsgKey {
  if (order.status === "pending") {
    if (order.paymentMethod && order.paymentMethod !== "cash" && order.paymentStatus !== "paid") {
      return "hotel.waitPay";
    }
    return "hotel.copy.pending";
  }
  if (order.status === "preparing") return "hotel.copy.preparing";
  if (order.status === "ready" && order.type === "delivery") return "hotel.copy.readyDelivery";
  if (order.status === "ready" && order.type === "pickup") return "hotel.copy.readyPickup";
  if (order.status === "ready") return "hotel.copy.readyDineIn";
  if (order.status === "delivering") return "hotel.copy.delivering";
  if (order.status === "completed") return "status.completed";
  if (order.status === "cancelled") return "status.cancelled";
  return "hotel.copy.pending";
}

function canAdvance(order: Order, kitchen: boolean, orders: boolean) {
  if (!order.nextStatus) return false;
  if (order.status === "pending" || order.status === "preparing") return kitchen;
  if (order.status === "ready" && (order.type === "pickup" || order.type === "dine-in")) {
    return orders || (order.type === "dine-in" && kitchen);
  }
  return false;
}

export default function HotelOrdersPage() {
  return (
    <Suspense fallback={<div className="lux-skeleton h-40 rounded-lg" />}>
      <HotelOrdersInner />
    </Suspense>
  );
}

function HotelOrdersInner() {
  const { user, refresh, locale, t } = useApp();
  const search = useSearchParams();
  const kitchen = search.get("view") === "kitchen";
  const { data: orders, reload } = useQuery<Order[]>("/api/orders");
  const rawTab = search.get("tab");
  const tab = ((rawTab === "pending_payment" ? "pending" : rawTab) as OrderStatus | "all") || (kitchen ? "pending" : "all");

  const visible = useMemo(() => {
    const list = orders ?? [];
    if (kitchen) {
      return list.filter((order) => order.status === "pending" || order.status === "preparing" || order.status === "ready");
    }
    if (tab === "all") return list;
    return list.filter((order) => order.status === tab);
  }, [orders, kitchen, tab]);

  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const module = kitchen ? "kitchen" : "orders";
  const canAdvanceKitchen = Boolean(user && hasPerm(user, "kitchen", "update"));
  const canAdvanceOrders = Boolean(user && hasPerm(user, "orders", "update"));

  async function patch(order: Order, body: Record<string, unknown>) {
    try {
      setError(null);
      setBusyId(order.id);
      await api(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify(body) });
      await reload();
      await refresh();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AccessGate module={module}>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={kitchen ? t("nav.kitchen") : t("hotel.orders")} />
      </div>
      {error ? <p className="mb-4 text-sm text-badge">{error}</p> : null}
      {!kitchen ? (
        <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
          {TABS.map((id) => (
            <a key={id} href={id === "all" ? "/hotel/orders" : `/hotel/orders?tab=${id}`}>
              <Chip active={tab === id}>{id === "all" ? t("cat.all") : t(`status.${id}` as "status.preparing")}</Chip>
            </a>
          ))}
        </div>
      ) : null}
      {!visible.length ? (
        <EmptyState title={t("hotel.noTickets")} body={t("hotel.noTicketsBody")} />
      ) : (
        <div className={`grid gap-4 ${kitchen ? "md:grid-cols-2 xl:grid-cols-3" : "md:grid-cols-2"}`}>
          {visible.map((order) => {
            const unpaidCash = order.paymentMethod === "cash" && order.paymentStatus === "unpaid";
            const showCollect = unpaidCash && canAdvanceOrders && order.type !== "delivery" && order.status !== "cancelled";
            const showAdvance = canAdvance(order, canAdvanceKitchen, canAdvanceOrders);
            return (
              <Card key={order.id} className={kitchen ? "min-h-56" : ""}>
                <div className="flex items-start justify-between gap-3">
                  <p className={`${kitchen ? "text-2xl" : "text-base"} font-semibold tracking-tight`}>#{order.number}</p>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-2 text-sm font-medium text-primary">{t(hotelCopy(order))}</p>
                <p className="mt-2 text-sm text-muted">
                  {t(`type.${order.type}` as "type.delivery")}
                  {order.tableLabel ? ` · ${t("table.seated", { name: order.tableLabel })}` : ""}
                  {` · ${formatRelativeTime(order.createdAt)}`}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {t(`pay.${order.paymentStatus ?? "unpaid"}` as "pay.unpaid")}
                </p>
                {order.status === "delivering" && order.riderName ? (
                  <p className="mt-1 text-sm font-medium">{t("hotel.rider", { name: order.riderName })}</p>
                ) : null}
                <ul className={`mt-4 space-y-1 ${kitchen ? "text-base" : "text-sm"}`}>
                  {order.items.map((line) => (
                    <li key={line.menuItemId} className="flex justify-between gap-3">
                      <span className="font-medium">
                        {line.quantity}× {pickLocalized(locale, line.name, line.nameAm, line.nameOm)}
                      </span>
                      <span className="text-muted">{formatMoney(line.price)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{formatMoney(order.total)}</span>
                  {showAdvance ? (
                    <Button
                      size={kitchen ? "lg" : "sm"}
                      disabled={busyId === order.id}
                      onClick={() => void patch(order, { advance: true })}
                    >
                      {order.nextStatus === "preparing"
                        ? t("hotel.startPrep")
                        : t("hotel.mark", { status: t(`status.${order.nextStatus}` as never) })}
                    </Button>
                  ) : null}
                </div>
                {showCollect ? (
                  <Button
                    className="mt-2 w-full"
                    variant="secondary"
                    size="sm"
                    disabled={busyId === order.id}
                    onClick={() => void patch(order, { collectCash: true })}
                  >
                    {t("hotel.collectCash")}
                  </Button>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </AccessGate>
  );
}
