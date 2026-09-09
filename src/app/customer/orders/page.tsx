"use client";

import { Clock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Rating, StatusBadge } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { formatMoney, formatRelativeTime } from "@/lib/format";
import { isMsgKey, pickLocalized, type MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Order } from "@/lib/types";

function customerCopyKey(order: Order): MsgKey {
  if (order.status === "cancelled") return "status.cancelled";
  const digital = order.paymentMethod && order.paymentMethod !== "cash";
  if (order.status === "pending" && digital && order.paymentStatus === "failed") return "order.copy.retryPay";
  if (order.status === "pending" && digital && order.paymentStatus !== "paid") return "order.copy.awaitingPay";
  if (order.status === "pending") return "order.copy.pending";
  if (order.status === "preparing") return "order.copy.preparing";
  if (order.status === "ready") return "order.copy.ready";
  if (order.status === "delivering") return "order.copy.delivering";
  if (order.status === "completed") return "order.copy.completed";
  return "order.copy.pending";
}

function canPayNow(order: Order) {
  if (order.status !== "pending") return false;
  if (!order.paymentMethod || order.paymentMethod === "cash") return false;
  return order.paymentStatus === "pending" || order.paymentStatus === "failed";
}

export default function OrdersPage() {
  const { refresh, locale, t } = useApp();
  const { data: orders, reload } = useQuery<Order[]>("/api/orders");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const pay = new URLSearchParams(window.location.search).get("pay");
    if (!pay) return;
    void api("/api/payments/verify", { method: "POST", body: JSON.stringify({ txRef: pay }) })
      .then(() => reload())
      .then(() => refresh())
      .catch(() => undefined);
  }, [reload, refresh]);

  async function payNow(order: Order) {
    setError(null);
    setBusyId(order.id);
    try {
      const result = await api<{ checkoutUrl?: string; paid?: boolean }>("/api/payments", {
        method: "POST",
        body: JSON.stringify({ orderIds: [order.id] }),
      });
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }
      await reload();
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(isMsgKey(message) ? t(message) : t("ui.errorBody"));
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(order: Order) {
    setError(null);
    setBusyId(order.id);
    try {
      await api(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ cancel: true }) });
      await reload();
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(isMsgKey(message) ? t(message) : t("ui.errorBody"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={t("orders.title")} backHref="/customer" />
      </div>
      {error ? <p className="mb-3 text-sm text-badge">{error}</p> : null}
      {!orders?.length ? (
        <EmptyState
          title={t("orders.empty")}
          body={t("orders.emptyBody")}
          action={
            <Link href="/customer">
              <Button>{t("cart.exploreCta")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {orders.map((order) => {
            const canCancel = order.status === "pending";
            return (
              <Card key={order.id}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold tracking-tight">#{order.number}</p>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-2 font-medium">
                  {pickLocalized(locale, order.hotelName ?? "", order.hotelNameAm, order.hotelNameOm)}
                </p>
                <p className="mt-1 text-sm font-medium text-primary">{t(customerCopyKey(order))}</p>
                <p className="mt-1 flex flex-wrap gap-3 text-sm text-muted">
                  <span>{t(`type.${order.type}` as MsgKey)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={14} /> {formatRelativeTime(order.createdAt)}
                  </span>
                </p>
                <p className="mt-1 text-sm">
                  {t(`pay.${order.paymentMethod ?? "cash"}` as MsgKey)} · {t(`pay.${order.paymentStatus ?? "unpaid"}` as MsgKey)}
                </p>
                {order.tableLabel ? <p className="mt-1 text-sm text-primary">{t("table.seated", { name: order.tableLabel })}</p> : null}
                <hr className="my-4 border-line" />
                <ul className="space-y-1 text-sm">
                  {order.items.map((line) => (
                    <li key={line.menuItemId} className="flex justify-between gap-3">
                      <span>{pickLocalized(locale, line.name, line.nameAm, line.nameOm)}</span>
                      <span className="text-muted">
                        {line.quantity} × {formatMoney(line.price)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex justify-between text-base font-semibold">
                  <span>{t("orders.total")}</span>
                  <span>{formatMoney(order.total)}</span>
                </div>
                {canPayNow(order) ? (
                  <Button className="mt-4 w-full" disabled={busyId === order.id} onClick={() => void payNow(order)}>
                    {t("pay.now")}
                  </Button>
                ) : null}
                {canCancel ? (
                  <Button
                    className="mt-2 w-full"
                    variant="secondary"
                    disabled={busyId === order.id}
                    onClick={() => void cancel(order)}
                  >
                    {t("orders.cancel")}
                  </Button>
                ) : null}
                {order.status === "completed" ? (
                  <div className="mt-4">
                    <p className="mb-1 text-sm font-medium">{t("orders.rate")}</p>
                    <Rating
                      value={0}
                      onRate={async (rating) => {
                        setError(null);
                        try {
                          await api("/api/reviews", {
                            method: "POST",
                            body: JSON.stringify({ hotelId: order.hotelId, rating }),
                          });
                          await reload();
                          await refresh();
                        } catch {
                          setError(t("ui.errorBody"));
                        }
                      }}
                    />
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
