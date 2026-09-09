"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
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
  const Arrow = dir === "desc" ? ArrowDown : ArrowUp;
  const dirLabel = dir === "desc" ? t("sort.desc") : t("sort.asc");

  return (
    <div className="no-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto">
      <span className="shrink-0 text-sm font-medium text-muted">{t("sort.label")}</span>
      {options.map((option) => {
        const active = sort === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              if (active) onDir();
              else onSort(option.id);
            }}
            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-sm ${
              active ? "bg-primary text-primary-ink" : "border border-line bg-surface"
            }`}
            aria-label={`${option.label}, ${dirLabel}`}
          >
            <Arrow size={14} strokeWidth={2} />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
