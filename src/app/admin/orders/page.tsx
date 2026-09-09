"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { formatMoney } from "@/lib/format";
import { useApp, useQuery } from "@/lib/store";
import type { Order } from "@/lib/types";
import { useState } from "react";

export default function AdminOrdersPage() {
  const { t, refresh } = useApp();
  const { data: orders, reload } = useQuery<Order[]>("/api/orders");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refund(order: Order) {
    setError("");
    setBusyId(order.id);
    try {
      await api(`/api/orders/${order.id}`, { method: "PATCH", body: JSON.stringify({ refund: true }) });
      await reload();
      await refresh();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("admin.allOrders")} />
      </div>
      {error ? <p className="mb-3 text-sm text-badge">{error}</p> : null}
      {!orders?.length ? (
        <EmptyState title={t("admin.noOrders")} body={t("admin.noOrdersBody")} />
      ) : (
        <>
          <div className="grid gap-3 lg:hidden">
            {orders.map((order) => (
              <article key={order.id} className="rounded-lg bg-surface p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">#{order.number}</p>
                    <p className="truncate text-sm text-muted">{order.hotelName}</p>
                    <p className="truncate text-sm text-muted">{order.customerName || "—"}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-2 text-sm capitalize">{order.type}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {order.paymentMethod} · {order.paymentStatus}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {order.riderName ? t("hotel.rider", { name: order.riderName }) : t("admin.noRider")}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{formatMoney(order.total)}</span>
                  {order.paymentStatus === "paid" ? (
                    <Button size="sm" variant="secondary" disabled={busyId === order.id} onClick={() => void refund(order)}>
                      {t("admin.refund")}
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-lg bg-surface shadow-card lg:block">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th>Hotel</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Order</th>
                  <th>Payment</th>
                  <th>Rider</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-t border-line">
                    <td className="px-4 py-3 font-semibold">#{order.number}</td>
                    <td>{order.hotelName}</td>
                    <td>{order.customerName || "—"}</td>
                    <td className="capitalize">{order.type}</td>
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="uppercase text-xs font-semibold tracking-wide">
                      {order.paymentMethod} · {order.paymentStatus}
                    </td>
                    <td>{order.riderName || "—"}</td>
                    <td>{formatMoney(order.total)}</td>
                    <td className="pr-4">
                      {order.paymentStatus === "paid" ? (
                        <Button size="sm" variant="secondary" disabled={busyId === order.id} onClick={() => void refund(order)}>
                          {t("admin.refund")}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
