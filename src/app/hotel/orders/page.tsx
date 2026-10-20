"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { DataPagination, DataTable, DataTableToolbar, type DataColumn, type DataFilter } from "@/components/ui/DataTable";
import { AccessGate } from "@/components/hotel/AccessGate";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { hasPerm } from "@/lib/permissions";
import { formatMoney, formatRelativeTime } from "@/lib/format";
import { pickLocalized, type MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Order, OrderStatus, OrderType } from "@/lib/types";
import { useDataTable } from "@/lib/useDataTable";

const STATUSES: OrderStatus[] = ["pending", "preparing", "ready", "delivering", "completed", "cancelled"];
const TYPES: OrderType[] = ["delivery", "pickup", "dine-in"];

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

  const kitchenRows = useMemo(() => {
    const list = orders ?? [];
    return list.filter((order) => order.status === "pending" || order.status === "preparing" || order.status === "ready");
  }, [orders]);

  const listRows = useMemo(() => {
    const list = orders ?? [];
    if (tab === "all") return list;
    return list.filter((order) => order.status === tab);
  }, [orders, tab]);

  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const module = kitchen ? "kitchen" : "orders";
  const canAdvanceKitchen = Boolean(user && hasPerm(user, "kitchen", "update"));
  const canAdvanceOrders = Boolean(user && hasPerm(user, "orders", "update"));

  const filters: DataFilter[] = useMemo(
    () => [
      {
        id: "status",
        label: t("list.status"),
        options: STATUSES.map((status) => ({ value: status, label: t(`status.${status}` as MsgKey) })),
      },
      {
        id: "type",
        label: t("list.type"),
        options: TYPES.map((type) => ({ value: type, label: t(`type.${type}` as MsgKey) })),
      },
    ],
    [t],
  );

  const table = useDataTable<Order>({
    rows: listRows,
    defaultSort: { id: "number", dir: "desc" },
    searchFn: (order, q) =>
      [`#${order.number}`, order.customerName, order.riderName, order.type, order.status, order.tableLabel]
        .join(" ")
        .toLowerCase()
        .includes(q),
    filterFn: (order, active) =>
      (!active.status || order.status === active.status) && (!active.type || order.type === active.type),
    getSortValue: (order, id) => {
      if (id === "number") return order.number;
      if (id === "type") return order.type;
      if (id === "status") return order.status;
      if (id === "total") return order.total;
      if (id === "when") return new Date(order.createdAt).getTime();
      return order.customerName || "";
    },
  });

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

  const columns: DataColumn<Order>[] = [
    { id: "number", header: "#", sortable: true, cell: (order) => <span className="font-semibold">#{order.number}</span> },
    {
      id: "customer",
      header: t("role.customer"),
      sortable: true,
      cell: (order) => order.customerName || order.tableLabel || "—",
    },
    {
      id: "type",
      header: t("list.type"),
      sortable: true,
      cell: (order) => t(`type.${order.type}` as MsgKey),
    },
    {
      id: "source",
      header: t("list.source"),
      cell: (order) => t(`source.${order.source ?? "web"}` as MsgKey),
    },
    { id: "status", header: t("list.status"), sortable: true, cell: (order) => <StatusBadge status={order.status} /> },
    {
      id: "payment",
      header: t("list.payment"),
      cell: (order) => t(`pay.${order.paymentStatus ?? "unpaid"}` as MsgKey),
    },
    { id: "when", header: "When", sortable: true, cell: (order) => formatRelativeTime(order.createdAt) },
    { id: "total", header: "Total", sortable: true, cell: (order) => formatMoney(order.total) },
  ];

  return (
    <AccessGate module={module}>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={kitchen ? t("nav.kitchen") : t("hotel.orders")} />
      </div>
      {error ? <p className="mb-4 text-sm text-badge">{error}</p> : null}

      {kitchen ? (
        !kitchenRows.length ? (
          <EmptyState title={t("hotel.noTickets")} body={t("hotel.noTicketsBody")} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {kitchenRows.map((order) => {
              const showAdvance = canAdvance(order, canAdvanceKitchen, canAdvanceOrders);
              return (
                <Card key={order.id} className="min-h-56">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-2xl font-semibold tracking-tight">#{order.number}</p>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-2 text-sm font-medium text-primary">{t(hotelCopy(order))}</p>
                  <p className="mt-2 text-sm text-muted">
                    {t(`type.${order.type}` as MsgKey)}
                    {` · ${t(`source.${order.source ?? "web"}` as MsgKey)}`}
                    {order.tableLabel ? ` · ${t("table.seated", { name: order.tableLabel })}` : ""}
                    {` · ${formatRelativeTime(order.createdAt)}`}
                  </p>
                  <ul className="mt-4 space-y-1 text-base">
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
                      <Button size="lg" disabled={busyId === order.id} onClick={() => void patch(order, { advance: true })}>
                        {order.nextStatus === "preparing"
                          ? t("hotel.startPrep")
                          : t("hotel.mark", { status: t(`status.${order.nextStatus}` as never) })}
                      </Button>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <>
          <DataTableToolbar
            query={table.query}
            onQuery={table.setSearch}
            filters={filters}
            filterValues={table.filters}
            onFilter={table.setFilter}
          />
          <DataTable
            columns={columns}
            rows={table.pageRows}
            rowKey={(order) => order.id}
            sort={table.sort}
            onSort={table.toggleSort}
            emptyTitle={t("hotel.noTickets")}
            emptyBody={t("hotel.noTicketsBody")}
            actions={(order) => {
              const unpaidCash = order.paymentMethod === "cash" && order.paymentStatus === "unpaid";
              const showCollect = unpaidCash && canAdvanceOrders && order.type !== "delivery" && order.status !== "cancelled";
              const showAdvance = canAdvance(order, canAdvanceKitchen, canAdvanceOrders);
              if (!showAdvance && !showCollect) return null;
              return (
                <div className="flex flex-col items-end gap-2">
                  {showAdvance ? (
                    <Button size="sm" disabled={busyId === order.id} onClick={() => void patch(order, { advance: true })}>
                      {order.nextStatus === "preparing"
                        ? t("hotel.startPrep")
                        : t("hotel.mark", { status: t(`status.${order.nextStatus}` as never) })}
                    </Button>
                  ) : null}
                  {showCollect ? (
                    <Button size="sm" variant="secondary" disabled={busyId === order.id} onClick={() => void patch(order, { collectCash: true })}>
                      {t("hotel.collectCash")}
                    </Button>
                  ) : null}
                </div>
              );
            }}
            footer={
              <DataPagination
                page={table.page}
                pageCount={table.pageCount}
                total={table.total}
                start={table.start}
                end={table.end}
                onPage={table.setPage}
              pageSize={table.pageSize}
              onPageSize={table.setPageSize}
              />
            }
          />
        </>
      )}
    </AccessGate>
  );
}
