"use client";

import { useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Primitives";
import { DataPagination, DataTable, DataTableToolbar, type DataColumn, type DataFilter } from "@/components/ui/DataTable";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { formatMoney } from "@/lib/format";
import type { MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Order, OrderStatus, OrderType, PaymentStatus } from "@/lib/types";
import { useDataTable } from "@/lib/useDataTable";

const STATUSES: OrderStatus[] = ["pending", "preparing", "ready", "delivering", "completed", "cancelled"];
const TYPES: OrderType[] = ["delivery", "pickup", "dine-in"];
const PAYMENTS: PaymentStatus[] = ["unpaid", "pending", "paid", "failed", "refunded"];

export default function AdminOrdersPage() {
  const { t, refresh } = useApp();
  const { data: orders, reload } = useQuery<Order[]>("/api/orders");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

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
        options: TYPES.map((type) => ({ value: type, label: type })),
      },
      {
        id: "payment",
        label: t("list.payment"),
        options: PAYMENTS.map((status) => ({ value: status, label: status })),
      },
    ],
    [t],
  );

  const table = useDataTable<Order>({
    rows: orders ?? [],
    defaultSort: { id: "number", dir: "desc" },
    searchFn: (order, q) =>
      [`#${order.number}`, order.hotelName, order.customerName, order.riderName, order.type, order.status, order.paymentStatus]
        .join(" ")
        .toLowerCase()
        .includes(q),
    filterFn: (order, active) =>
      (!active.status || order.status === active.status) &&
      (!active.type || order.type === active.type) &&
      (!active.payment || order.paymentStatus === active.payment),
    getSortValue: (order, id) => {
      if (id === "number") return order.number;
      if (id === "hotel") return order.hotelName;
      if (id === "customer") return order.customerName || "";
      if (id === "type") return order.type;
      if (id === "status") return order.status;
      if (id === "payment") return order.paymentStatus;
      if (id === "total") return order.total;
      return "";
    },
  });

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

  const columns: DataColumn<Order>[] = [
    { id: "number", header: "#", sortable: true, cell: (order) => <span className="font-semibold">#{order.number}</span> },
    { id: "hotel", header: t("list.hotel"), sortable: true, cell: (order) => order.hotelName },
    { id: "customer", header: t("role.customer"), sortable: true, cell: (order) => order.customerName || "—" },
    { id: "type", header: t("list.type"), sortable: true, cell: (order) => <span className="capitalize">{order.type}</span> },
    {
      id: "source",
      header: t("list.source"),
      cell: (order) => t(`source.${order.source ?? "web"}` as MsgKey),
    },
    { id: "status", header: t("list.status"), sortable: true, cell: (order) => <StatusBadge status={order.status} /> },
    {
      id: "payment",
      header: t("list.payment"),
      sortable: true,
      cell: (order) => (
        <span className="text-xs font-semibold uppercase tracking-wide">
          {order.paymentMethod} · {order.paymentStatus}
        </span>
      ),
    },
    { id: "rider", header: t("role.delivery"), cell: (order) => order.riderName || "—" },
    { id: "total", header: "Total", sortable: true, cell: (order) => formatMoney(order.total) },
  ];

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("admin.allOrders")} />
      </div>
      {error ? <p className="mb-3 text-sm text-badge">{error}</p> : null}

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
        emptyTitle={t("admin.noOrders")}
        emptyBody={t("admin.noOrdersBody")}
        actions={(order) =>
          order.paymentStatus === "paid" ? (
            <Button size="sm" variant="secondary" disabled={busyId === order.id} onClick={() => void refund(order)}>
              {t("admin.refund")}
            </Button>
          ) : null
        }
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
  );
}
