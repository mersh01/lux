"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Plus, Search, X } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Primitives";
import { PAGE_SIZES, type DataTableSort, type PageSize, type SortDir } from "@/lib/useDataTable";
import { useApp } from "@/lib/store";

export type DataColumn<T> = {
  id: string;
  header: string;
  sortable?: boolean;
  className?: string;
  cell: (row: T) => ReactNode;
};

export type DataFilter = {
  id: string;
  label: string;
  options: { value: string; label: string }[];
};

function SortIcon({ active, dir }: { active: boolean; dir?: SortDir }) {
  if (!active || !dir) return <ArrowUpDown size={14} strokeWidth={1.75} className="opacity-40" />;
  return dir === "asc" ? <ArrowUp size={14} strokeWidth={2} /> : <ArrowDown size={14} strokeWidth={2} />;
}

export function DataTableToolbar({
  query,
  onQuery,
  searchPlaceholder,
  filters,
  filterValues,
  onFilter,
  addLabel,
  addOpen,
  onAddToggle,
}: {
  query: string;
  onQuery: (value: string) => void;
  searchPlaceholder?: string;
  filters?: DataFilter[];
  filterValues: Record<string, string>;
  onFilter: (id: string, value: string) => void;
  addLabel?: string;
  addOpen?: boolean;
  onAddToggle?: () => void;
}) {
  const { t } = useApp();

  return (
    <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="sr-only">{t("list.search")}</span>
          <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={searchPlaceholder || t("list.search")}
            className="h-10 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </label>
        {(filters ?? []).map((filter) => (
          <label key={filter.id} className="block min-w-[9rem]">
            <span className="mb-1 block text-xs font-medium text-muted">{filter.label}</span>
            <select
              value={filterValues[filter.id] || ""}
              onChange={(event) => onFilter(filter.id, event.target.value)}
              className="h-10 w-full rounded-md border border-line bg-surface px-2 text-sm outline-none focus:border-primary"
            >
              <option value="">{t("list.filterAll")}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {onAddToggle && addLabel ? (
        <Button type="button" size="sm" variant={addOpen ? "secondary" : "primary"} icon={addOpen ? X : Plus} onClick={onAddToggle}>
          {addOpen ? t("list.closeAdd") : addLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function DataPagination({
  page,
  pageCount,
  total,
  start,
  end,
  onPage,
  pageSize,
  onPageSize,
}: {
  page: number;
  pageCount: number;
  total: number;
  start: number;
  end: number;
  onPage: (page: number) => void;
  pageSize: PageSize;
  onPageSize: (size: PageSize) => void;
}) {
  const { t } = useApp();
  if (total === 0) return null;

  return (
    <div className="flex flex-col gap-3 border-t border-line px-3 py-3 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <p className="text-muted">{t("list.showing", { start: total ? start + 1 : 0, end, total })}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-xs font-medium text-muted">{t("list.perPage")}</span>
          {PAGE_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onPageSize(size)}
              className={`h-8 min-w-8 rounded-md px-2 text-xs font-semibold transition-colors ${
                pageSize === size ? "bg-primary text-primary-ink" : "border border-line bg-surface hover:border-primary/40"
              }`}
            >
              {size}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("list.prev")}>
            <ChevronLeft size={16} strokeWidth={2} />
          </Button>
          <span className="min-w-[4.5rem] text-center text-xs font-semibold">
            {page} / {pageCount}
          </span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
            aria-label={t("list.next")}
          >
            <ChevronRight size={16} strokeWidth={2} />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  sort,
  onSort,
  emptyTitle,
  emptyBody,
  actions,
  expandedId,
  expandedRow,
  footer,
}: {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort?: DataTableSort | null;
  onSort?: (id: string) => void;
  emptyTitle?: string;
  emptyBody?: string;
  actions?: (row: T) => ReactNode;
  expandedId?: string | null;
  expandedRow?: (row: T) => ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useApp();
  const colSpan = columns.length + (actions ? 1 : 0);

  if (!rows.length) {
    return <EmptyState title={emptyTitle || t("list.empty")} body={emptyBody || t("list.emptyBody")} />;
  }

  return (
    <div className="overflow-hidden rounded-lg bg-surface shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line bg-surface-muted/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              {columns.map((column) => {
                const sortable = Boolean(column.sortable && onSort);
                const active = sort?.id === column.id;
                return (
                  <th key={column.id} className={`px-3 py-3 font-semibold ${column.className || ""}`}>
                    {sortable ? (
                      <button type="button" onClick={() => onSort?.(column.id)} className="inline-flex items-center gap-1 hover:text-ink">
                        {column.header}
                        <SortIcon active={Boolean(active)} dir={active ? sort?.dir : undefined} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              {actions ? <th className="px-3 py-3 text-right font-semibold">{t("list.actions")}</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = rowKey(row);
              const open = expandedId === id;
              return (
                <Fragment key={id}>
                  <tr className="border-t border-line align-top">
                    {columns.map((column) => (
                      <td key={column.id} className={`px-3 py-3 ${column.className || ""}`}>
                        {column.cell(row)}
                      </td>
                    ))}
                    {actions ? <td className="px-3 py-3 text-right">{actions(row)}</td> : null}
                  </tr>
                  {open && expandedRow ? (
                    <tr className="border-t border-line bg-surface-muted/40">
                      <td colSpan={colSpan} className="px-3 py-4">
                        {expandedRow(row)}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}
