"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp, useQuery } from "@/lib/store";
import { api } from "@/lib/api";
import { useSSE } from "@/lib/useSSE";
import { Button } from "@/components/ui/Button";
import { ChefHat, Clock, Check, UtensilsCrossed, Truck, ShoppingBag, Volume2, VolumeX } from "lucide-react";
import type { Order } from "@/lib/types";

function elapsedMinutes(from?: string | null): number {
  if (!from) return 0;
  return Math.floor((Date.now() - new Date(from).getTime()) / 60000);
}

function timerColor(minutes: number): string {
  if (minutes < 5) return "#22c55e";
  if (minutes < 15) return "#eab308";
  return "#ef4444";
}

function formatTimer(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function typeIcon(type: string) {
  if (type === "delivery") return <Truck size={16} />;
  if (type === "dine-in") return <UtensilsCrossed size={16} />;
  return <ShoppingBag size={16} />;
}

function playBeep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.type = "sine";
    gain.gain.value = 0.3;
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.frequency.value = 1100;
      osc2.type = "sine";
      gain2.gain.value = 0.3;
      osc2.start();
      osc2.stop(ctx.currentTime + 0.2);
    }, 180);
  } catch { /* Audio not available */ }
}

export default function KitchenDisplayPage() {
  const { t, locale } = useApp();
  const [soundOn, setSoundOn] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const prevCountRef = useRef(0);
  const [, tick] = useState(0);

  const { data: orders, reload } = useQuery<Order[]>("/api/orders?status=preparing&role=hotel");

  const l = useCallback(
    (item: { name: string; nameAm?: string; nameOm?: string }) =>
      (locale === "am" && item.nameAm) || (locale === "om" && item.nameOm) || item.name,
    [locale],
  );

  // SSE for live updates
  useSSE("/api/sse/hotel", useCallback((_type: string) => {
    void reload();
  }, [reload]));

  // Timer tick every 30s
  useEffect(() => {
    const interval = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  // Audio notification on new orders
  useEffect(() => {
    if (!orders) return;
    if (prevCountRef.current > 0 && orders.length > prevCountRef.current && soundOn) {
      playBeep();
    }
    prevCountRef.current = orders.length;
  }, [orders, soundOn]);

  const markReady = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await api(`/api/orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ advance: true }),
      });
      void reload();
    } catch { /* error handled */ }
    finally {
      setBusyId(null);
    }
  };

  const preparing = orders ?? [];

  return (
    <div className="kds">
      <header className="kds__header">
        <div className="kds__title">
          <ChefHat size={28} />
          <h1>{t("nav.kitchen" as never) || "Kitchen"}</h1>
          <span className="kds__count">{preparing.length} {preparing.length === 1 ? "ticket" : "tickets"}</span>
        </div>
        <button
          className="kds__sound-btn"
          onClick={() => setSoundOn(!soundOn)}
          title={soundOn ? "Mute" : "Unmute"}
        >
          {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
      </header>

      {preparing.length === 0 ? (
        <div className="kds__empty">
          <ChefHat size={64} strokeWidth={1} />
          <p>No active tickets</p>
          <small>New orders will appear here automatically</small>
        </div>
      ) : (
        <div className="kds__grid">
          {preparing.map((order) => {
            const mins = elapsedMinutes(order.preparingAt);
            const color = timerColor(mins);
            return (
              <div
                key={order.id}
                className="kds__ticket"
                style={{ borderTopColor: color }}
              >
                <div className="kds__ticket-header">
                  <span className="kds__order-num">#{order.number}</span>
                  <span className="kds__type-badge">
                    {typeIcon(order.type)}
                    {order.type === "dine-in" && order.tableLabel
                      ? order.tableLabel
                      : order.type}
                  </span>
                  <span className="kds__timer" style={{ color }}>
                    <Clock size={14} />
                    {formatTimer(mins)}
                  </span>
                </div>

                <ul className="kds__items">
                  {order.items.map((item, i) => (
                    <li key={i} className="kds__item">
                      <span className="kds__qty-circle">{item.quantity}</span>
                      <span>{l(item)}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  onClick={() => markReady(order.id)}
                  disabled={busyId === order.id}
                  className="kds__ready-btn"
                >
                  <Check size={18} /> Mark Ready
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <style>{`
        .kds {
          padding: 1rem; min-height: 100vh;
          background: var(--lux-bg);
        }
        .kds__header {
          display: flex; justify-content: space-between; align-items: center;
          padding: 0.75rem 1rem; margin-bottom: 1rem;
          background: var(--lux-surface);
          border-radius: var(--lux-radius-md);
          box-shadow: var(--lux-shadow);
        }
        .kds__title { display: flex; align-items: center; gap: 0.75rem; }
        .kds__title h1 { margin: 0; font-size: 1.35rem; }
        .kds__count {
          background: var(--lux-primary); color: var(--lux-primary-ink);
          padding: 0.2rem 0.6rem; border-radius: 1rem;
          font-size: 0.8rem; font-weight: 700;
        }
        .kds__sound-btn {
          background: none; border: 1px solid var(--lux-border);
          border-radius: 8px; padding: 0.5rem; cursor: pointer;
          color: var(--lux-text);
        }
        .kds__empty {
          display: flex; flex-direction: column; align-items: center;
          justify-content: center; min-height: 60vh;
          color: var(--lux-text-muted);
        }
        .kds__empty p { font-size: 1.25rem; margin: 1rem 0 0.25rem; }
        .kds__grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1rem;
        }
        .kds__ticket {
          background: var(--lux-surface);
          border-radius: var(--lux-radius-md);
          border-top: 4px solid;
          padding: 1rem;
          box-shadow: var(--lux-shadow);
          display: flex; flex-direction: column;
          animation: kds-slide-in 0.3s ease-out;
        }
        @keyframes kds-slide-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .kds__ticket-header {
          display: flex; align-items: center; gap: 0.5rem;
          margin-bottom: 0.75rem; padding-bottom: 0.75rem;
          border-bottom: 1px solid var(--lux-border);
        }
        .kds__order-num { font-size: 1.4rem; font-weight: 800; }
        .kds__type-badge {
          display: flex; align-items: center; gap: 0.25rem;
          background: var(--lux-bg);
          padding: 0.2rem 0.5rem; border-radius: 6px;
          font-size: 0.75rem; font-weight: 600; text-transform: capitalize;
        }
        .kds__timer {
          margin-left: auto; display: flex; align-items: center; gap: 0.25rem;
          font-weight: 700; font-size: 0.9rem;
        }
        .kds__items {
          list-style: none; padding: 0; margin: 0 0 0.75rem;
          flex: 1;
        }
        .kds__item {
          display: flex; align-items: center; gap: 0.5rem;
          padding: 0.4rem 0; font-size: 1rem;
          border-bottom: 1px dashed var(--lux-border);
        }
        .kds__item:last-child { border-bottom: none; }
        .kds__qty-circle {
          width: 28px; height: 28px; border-radius: 50%;
          background: var(--lux-primary); color: var(--lux-primary-ink);
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 0.85rem; flex-shrink: 0;
        }
        .kds__ready-btn {
          width: 100%; margin-top: auto;
          font-size: 1rem; padding: 0.75rem;
        }
      `}</style>
    </div>
  );
}
