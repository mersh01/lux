"use client";

import { Clock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { ReviewComposer } from "@/components/reviews/ReviewSection";
import { Card, EmptyState, StatusBadge } from "@/components/ui/Primitives";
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
  const [notice, setNotice] = useState<string | null>(null);
  const [checkingPay, setCheckingPay] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pay = params.get("pay") || params.get("tx_ref") || params.get("trx_ref");
    const paymentHint = params.get("payment");
    if (!pay) return;

    if (paymentHint === "paid") setNotice(t("payment.confirmed"));
    if (paymentHint === "failed") setNotice(t("payment.notCompleted"));

    let cancelled = false;
    setCheckingPay(true);
    void (async () => {
      try {
        const result = await api<{ paid?: boolean; status?: string }>("/api/payments/verify", {
          method: "POST",
          body: JSON.stringify({ txRef: pay }),
        });
        if (cancelled) return;
        await reload();
        await refresh();
        if (result.paid) {
          setNotice(t("payment.confirmed"));
          setError(null);
        } else if (result.status === "failed" || paymentHint === "failed") {
          setNotice(t("payment.notCompleted"));
        }
        window.history.replaceState({}, "", "/customer/orders");
      } catch {
        if (!cancelled) setNotice(t("payment.notCompleted"));
      } finally {
        if (!cancelled) setCheckingPay(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reload, refresh, t]);

  async function payNow(order: Order) {
    setError(null);
    setNotice(null);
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
      if (result.paid) {
        setNotice(t("payment.confirmed"));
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
      {checkingPay ? <p className="mb-3 text-sm text-muted">{t("payment.checking")}</p> : null}
      {notice ? <p className="mb-3 text-sm font-medium text-primary">{notice}</p> : null}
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
                    <p className="mb-2 text-sm font-medium">{t("orders.rate")}</p>
                    <ReviewComposer
                      hotelId={order.hotelId}
                      onSaved={() => {
                        void reload();
                        void refresh();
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
