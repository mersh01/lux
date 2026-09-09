"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { Badge } from "@/components/ui/Primitives";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { badgeLabel, formatRelativeTime } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { MsgKey } from "@/lib/i18n";
import type { AppNotification } from "@/lib/types";

export function NotificationBell() {
  const { t, unreadNotifications, refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const box = useRef<HTMLDivElement>(null);

  async function load() {
    const data = await api<{ items: AppNotification[] }>("/api/notifications");
    setItems(data.items);
  }

  useEffect(() => {
    if (!open) return;
    void load();
    function onPointer(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        className="relative grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"
        aria-label={t("notify.title")}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={18} />
        <Badge value={badgeLabel(unreadNotifications)} />
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(calc(100vw-2rem),22rem)] overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-card">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <p className="text-sm font-bold">{t("notify.title")}</p>
            {items.length ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await api("/api/notifications", { method: "PATCH" });
                  await refresh();
                  await load();
                }}
              >
                {t("notify.markAll")}
              </Button>
            ) : null}
          </div>
          <div className="max-h-80 overflow-y-auto p-3">
            {!items.length ? (
              <p className="text-sm text-muted">{t("notify.empty")}</p>
            ) : (
              <ul className="space-y-3">
                {items.map((item) => {
                  const params = { ...item.params };
                  if (item.key === "notify.orderStatus" && params.status) {
                    params.status = t(`status.${params.status}` as MsgKey);
                  }
                  const text = t(item.key as MsgKey, params);
                  return (
                    <li key={item.id} className={item.read ? "opacity-60" : ""}>
                      <Link
                        href={item.href || "#"}
                        className="block"
                        onClick={async () => {
                          await api(`/api/notifications/${item.id}`, { method: "PATCH" });
                          await refresh();
                          setOpen(false);
                        }}
                      >
                        <p className="text-sm font-semibold">{text}</p>
                        <p className="text-xs text-muted">{formatRelativeTime(item.createdAt)}</p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
