"use client";

import { ArrowDownAZ, ArrowUpAZ } from "lucide-react";
import { useApp } from "@/lib/store";

export type RestaurantSort = "famous" | "distance" | "rating";

export function SortBar({
  sort,
  dir,
  onSort,
  onDir,
}: {
  sort: RestaurantSort;
  dir: "asc" | "desc";
  onSort: (sort: RestaurantSort) => void;
  onDir: () => void;
}) {
  const { t } = useApp();
  const options: { id: RestaurantSort; label: string }[] = [
    { id: "famous", label: t("sort.famous") },
    { id: "distance", label: t("sort.distance") },
    { id: "rating", label: t("sort.rating") },
  ];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-muted">{t("sort.label")}</span>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onSort(option.id)}
          className={`h-9 rounded-md px-3 text-sm ${
            sort === option.id ? "bg-primary text-primary-ink" : "bg-surface border border-line"
          }`}
        >
          {option.label}
        </button>
      ))}
      <button
        type="button"
        onClick={onDir}
        className="inline-flex h-9 items-center gap-1 rounded-md border border-line bg-surface px-3 text-sm"
        aria-label={dir === "desc" ? t("sort.desc") : t("sort.asc")}
      >
        {dir === "desc" ? <ArrowDownAZ size={16} /> : <ArrowUpAZ size={16} />}
        {dir === "desc" ? t("sort.desc") : t("sort.asc")}
      </button>
    </div>
  );
}
