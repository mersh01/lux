"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp, useQuery } from "@/lib/store";
import { api } from "@/lib/api";
import { useSSE } from "@/lib/useSSE";
import { Button } from "@/components/ui/Button";
import {
  UtensilsCrossed, Clock, CheckCircle, ShoppingBag, Users, Hash,
} from "lucide-react";
import type { Order } from "@/lib/types";

type Tab = "dine-in" | "pickup" | "all";

function elapsed(from?: string | null): string {
  if (!from) return "";
  const mins = Math.floor((Date.now() - new Date(from).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
}

export default function WaiterDashboardPage() {
  const { t, locale } = useApp();
  const [tab, setTab] = useState<Tab>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, tick] = useState(0);

  const { data: orders, reload } = useQuery<Order[]>("/api/orders?role=hotel&status=preparing,ready");

  useSSE("/api/sse/hotel", useCallback(() => {
    void reload();
  }, [reload]));

  useEffect(() => {
    const interval = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const l = useCallback(
    (item: { name: string; nameAm?: string; nameOm?: string }) =>
      (locale === "am" && item.nameAm) || (locale === "om" && item.nameOm) || item.name,
    [locale],
  );

  const filtered = (orders ?? []).filter((o) => {
    if (tab === "dine-in") return o.type === "dine-in";
    if (tab === "pickup") return o.type === "pickup";
    return o.type === "dine-in" || o.type === "pickup";
  });

  const byStatus = {
    preparing: filtered.filter((o) => o.status === "preparing"),
    ready: filtered.filter((o) => o.status === "ready"),
  };

  const completeOrder = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await api(`/api/orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ advance: true }),
      });
      void reload();
    } catch { /* handled */ }
    finally {
      setBusyId(null);
    }
  };

  return (
    <div className="waiter">
      <header className="waiter__header">
        <div className="waiter__title">
          <Users size={24} />
          <h1>{t("nav.waiter" as never) || "Waiter"}</h1>
        </div>
        <div className="waiter__tabs">
          {(["all", "dine-in", "pickup"] as Tab[]).map((t) => (
            <button
              key={t}
              className={`waiter__tab ${tab === t ? "waiter__tab--active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t === "dine-in" && <UtensilsCrossed size={14} />}
              {t === "pickup" && <ShoppingBag size={14} />}
              {t === "all" && <Hash size={14} />}
              {t === "dine-in" ? "Dine-In" : t === "pickup" ? "Pickup" : "All"}
            </button>
          ))}
        </div>
      </header>

      <div className="waiter__columns">
        {/* Preparing Column */}
        <section className="waiter__column">
          <h2 className="waiter__col-title waiter__col-title--preparing">
            <Clock size={18} /> Preparing ({byStatus.preparing.length})
          </h2>
          {byStatus.preparing.length === 0 ? (
            <p className="waiter__empty">No orders preparing</p>
          ) : (
            byStatus.preparing.map((order) => (
              <div key={order.id} className="waiter__card">
                <div className="waiter__card-header">
                  <span className="waiter__order-num">#{order.number}</span>
                  <span className="waiter__badge waiter__badge--type">
                    {order.type === "dine-in" ? <UtensilsCrossed size={12} /> : <ShoppingBag size={12} />}
                    {order.type === "dine-in" && order.tableLabel ? order.tableLabel : order.type}
                  </span>
                  <span className="waiter__time">{elapsed(order.preparingAt || order.createdAt)}</span>
                </div>
                <ul className="waiter__items">
                  {order.items.map((item, i) => (
                    <li key={i}>
                      <strong>{item.quantity}×</strong> {l(item)}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>

        {/* Ready Column */}
        <section className="waiter__column">
          <h2 className="waiter__col-title waiter__col-title--ready">
            <CheckCircle size={18} /> Ready to Serve ({byStatus.ready.length})
          </h2>
          {byStatus.ready.length === 0 ? (
            <p className="waiter__empty">No orders ready</p>
          ) : (
            byStatus.ready.map((order) => (
              <div key={order.id} className="waiter__card waiter__card--ready">
                <div className="waiter__card-header">
                  <span className="waiter__order-num">#{order.number}</span>
                  <span className="waiter__badge waiter__badge--type">
                    {order.type === "dine-in" ? <UtensilsCrossed size={12} /> : <ShoppingBag size={12} />}
                    {order.type === "dine-in" && order.tableLabel ? order.tableLabel : order.type}
                  </span>
                  <span className="waiter__time">{elapsed(order.readyAt || order.createdAt)}</span>
                </div>
                <ul className="waiter__items">
                  {order.items.map((item, i) => (
                    <li key={i}>
                      <strong>{item.quantity}×</strong> {l(item)}
                    </li>
                  ))}
                </ul>
                <Button onClick={() => completeOrder(order.id)} disabled={busyId === order.id} className="waiter__serve-btn">
                  <CheckCircle size={16} /> Serve & Complete
                </Button>
              </div>
            ))
          )}
        </section>
      </div>

      <style>{`
        .waiter { padding: 1rem; min-height: 100vh; background: var(--lux-bg); }
        .waiter__header {
          display: flex; justify-content: space-between; align-items: center;
          flex-wrap: wrap; gap: 0.75rem;
          padding: 0.75rem 1rem; margin-bottom: 1rem;
          background: var(--lux-surface);
          border-radius: var(--lux-radius-md);
          box-shadow: var(--lux-shadow);
        }
        .waiter__title { display: flex; align-items: center; gap: 0.5rem; }
        .waiter__title h1 { margin: 0; font-size: 1.25rem; }
        .waiter__tabs { display: flex; gap: 0.25rem; }
        .waiter__tab {
          display: flex; align-items: center; gap: 0.3rem;
          padding: 0.4rem 0.8rem; border: 1px solid var(--lux-border);
          border-radius: 8px; background: none; cursor: pointer;
          font-size: 0.8rem; font-weight: 500; transition: all 0.15s;
        }
        .waiter__tab--active {
          background: var(--lux-primary); color: var(--lux-primary-ink);
          border-color: var(--lux-primary);
        }
        .waiter__columns {
          display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;
        }
        @media (max-width: 768px) { .waiter__columns { grid-template-columns: 1fr; } }
        .waiter__column {
          background: var(--lux-surface);
          border-radius: var(--lux-radius-md);
          padding: 1rem;
          box-shadow: var(--lux-shadow);
        }
        .waiter__col-title {
          display: flex; align-items: center; gap: 0.5rem;
          margin: 0 0 1rem; font-size: 1rem;
          padding-bottom: 0.75rem; border-bottom: 2px solid;
        }
        .waiter__col-title--preparing { border-color: #eab308; color: var(--lux-warning); }
        .waiter__col-title--ready { border-color: #22c55e; color: var(--lux-success); }
        .waiter__card {
          padding: 0.75rem; border-radius: 10px;
          border: 1px solid var(--lux-border);
          margin-bottom: 0.75rem;
          animation: waiter-fade 0.25s ease-out;
        }
        @keyframes waiter-fade {
          from { opacity: 0; transform: translateX(-10px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .waiter__card--ready { border-color: var(--lux-success); background: var(--lux-success-soft); }
        .waiter__card-header {
          display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;
        }
        .waiter__order-num { font-size: 1.15rem; font-weight: 800; }
        .waiter__badge { 
          display: inline-flex; align-items: center; gap: 0.2rem;
          padding: 0.15rem 0.45rem; border-radius: 6px; font-size: 0.7rem; font-weight: 600;
        }
        .waiter__badge--type { background: var(--lux-bg); text-transform: capitalize; }
        .waiter__time { margin-left: auto; font-size: 0.75rem; color: var(--lux-text-muted); }
        .waiter__items {
          list-style: none; padding: 0; margin: 0 0 0.5rem;
          font-size: 0.875rem;
        }
        .waiter__items li {
          padding: 0.2rem 0;
          border-bottom: 1px dashed var(--lux-border);
        }
        .waiter__items li:last-child { border-bottom: none; }
        .waiter__serve-btn { width: 100%; }
        .waiter__empty { text-align: center; color: var(--lux-text-muted); padding: 2rem 0; }
      `}</style>
    </div>
  );
}
