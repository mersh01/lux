"use client";

import { useMemo, useState } from "react";

export const PAGE_SIZES = [10, 20, 30, 40, 50] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export type SortDir = "asc" | "desc";

export type DataTableSort = {
  id: string;
  dir: SortDir;
};

export function useDataTable<T>({
  rows,
  searchFn,
  filterFn,
  getSortValue,
  defaultSort,
  defaultPageSize = 10,
}: {
  rows: T[];
  searchFn?: (row: T, query: string) => boolean;
  filterFn?: (row: T, filters: Record<string, string>) => boolean;
  getSortValue?: (row: T, sortId: string) => string | number | null | undefined;
  defaultSort?: DataTableSort;
  defaultPageSize?: PageSize;
}) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<DataTableSort | null>(defaultSort ?? null);
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);
  const [page, setPage] = useState(1);

  function setFilter(id: string, value: string) {
    setFilters((current) => ({ ...current, [id]: value }));
    setPage(1);
  }

  function setSearch(value: string) {
    setQuery(value);
    setPage(1);
  }

  function changePageSize(size: PageSize) {
    setPageSize(size);
    setPage(1);
  }

  function toggleSort(id: string) {
    setSort((current) => {
      if (!current || current.id !== id) return { id, dir: "asc" };
      if (current.dir === "asc") return { id, dir: "desc" };
      return null;
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (q && searchFn && !searchFn(row, q)) return false;
      if (filterFn && !filterFn(row, filters)) return false;
      return true;
    });
  }, [rows, query, filters, searchFn, filterFn]);

  const sorted = useMemo(() => {
    if (!sort || !getSortValue) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = getSortValue(a, sort.id);
      const bv = getSortValue(b, sort.id);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sort, getSortValue]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * pageSize;
  const pageRows = sorted.slice(start, start + pageSize);

  return {
    query,
    setSearch,
    filters,
    setFilter,
    sort,
    toggleSort,
    pageSize,
    setPageSize: changePageSize,
    page: safePage,
    setPage,
    pageCount,
    total: sorted.length,
    pageRows,
    start,
    end: Math.min(start + pageSize, sorted.length),
  };
}
