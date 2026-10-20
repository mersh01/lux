"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp, useQuery } from "@/lib/store";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Field, TextAreaField, SelectField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import {
  Phone,
  Search,
  ShoppingCart,
  MapPin,
  Plus,
  Minus,
  Trash2,
  Send,
  X,
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";
import type { MenuItem, Hotel, CallOrder } from "@/lib/types";

/* ─── Types ─────────────────────────────────────────────────────────────── */

type CartItem = {
  menuItemId: string;
  name: string;
  nameAm?: string;
  nameOm?: string;
  price: number;
  quantity: number;
};

/* ─── Call Center Page ──────────────────────────────────────────────────── */

export default function CallCenterPage() {
  const { t, locale } = useApp();

  // Call form state
  const [callerPhone, setCallerPhone] = useState("");
  const [callerName, setCallerName] = useState("");
  const [notes, setNotes] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [activeCallId, setActiveCallId] = useState<string | null>(null);

  // Restaurant search
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedHotelId, setSelectedHotelId] = useState<string | null>(null);

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Data queries
  const { data: hotels } = useQuery<Hotel[]>(searchTerm.length >= 2 ? `/api/hotels?search=${encodeURIComponent(searchTerm)}` : "/api/hotels");
  const { data: menuItems } = useQuery<MenuItem[]>(selectedHotelId ? `/api/menu?hotelId=${selectedHotelId}` : null);
  const { data: recentCalls, reload: reloadCalls } = useQuery<CallOrder[]>("/api/call-orders?limit=20");

  const l = useCallback(
    (item: { name: string; nameAm?: string; nameOm?: string }) =>
      (locale === "am" && item.nameAm) || (locale === "om" && item.nameOm) || item.name,
    [locale],
  );

  // ─── Call Management ────────────────────────────────────────────────────

  const startCall = async () => {
    if (!callerPhone.trim()) return;
    try {
      const result = await api<{ id: string }>("/api/call-orders", {
        method: "POST",
        body: JSON.stringify({
          callerPhone: callerPhone.trim(),
          callerName: callerName.trim(),
          notes: notes.trim(),
          deliveryAddress: deliveryAddress.trim(),
        }),
      });
      setActiveCallId(result.id);
    } catch {
      // Handled by api()
    }
  };

  // ─── Cart Management ───────────────────────────────────────────────────

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) => (c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          nameAm: item.nameAm,
          nameOm: item.nameOm,
          price: item.price,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c))
        .filter((c) => c.quantity > 0),
    );
  };

  const removeFromCart = (menuItemId: string) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  };

  const cartTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  // ─── Submit Order ──────────────────────────────────────────────────────

  const submitOrder = async () => {
    if (!activeCallId || !selectedHotelId || cart.length === 0) return;
    setSubmitting(true);
    try {
      await api(`/api/call-orders/${activeCallId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "submitted",
          hotelId: selectedHotelId,
          items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity })),
          deliveryAddress: deliveryAddress.trim(),
          paymentMethod: "cash",
        }),
      });
      setShowSuccess(true);
      setCart([]);
      setActiveCallId(null);
      setCallerPhone("");
      setCallerName("");
      setNotes("");
      setDeliveryAddress("");
      setSelectedHotelId(null);
      setSearchTerm("");
      void reloadCalls();
    } catch {
      // Error handled by api()
    } finally {
      setSubmitting(false);
    }
  };

  const resetCall = () => {
    setActiveCallId(null);
    setCallerPhone("");
    setCallerName("");
    setNotes("");
    setDeliveryAddress("");
    setCart([]);
    setSelectedHotelId(null);
    setSearchTerm("");
  };

  // Auto-dismiss success
  useEffect(() => {
    if (showSuccess) {
      const timer = setTimeout(() => setShowSuccess(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [showSuccess]);

  return (
    <div className="call-center">
      <div className="call-center__header">
        <Phone size={24} />
        <h1>{t("nav.callCenter" as never) || "Call Center"}</h1>
        <span className="call-center__badge">4545</span>
      </div>

      <div className="call-center__grid">
        {/* ─── Left: Caller Info ─────────────────────────────────────── */}
        <section className="call-center__panel call-center__caller">
          <h2><Phone size={18} /> {activeCallId ? "Active Call" : "New Call"}</h2>
          <div className="call-center__form">
            <Field
              label="Caller Phone"
              value={callerPhone}
              onChange={(e) => setCallerPhone(e.target.value)}
              placeholder="+251..."
              disabled={!!activeCallId}
            />
            <Field
              label="Caller Name"
              value={callerName}
              onChange={(e) => setCallerName(e.target.value)}
              placeholder="Optional"
              disabled={!!activeCallId}
            />
            <Field
              label="Delivery Address"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Street, building, area..."
            />
            <TextAreaField
              label="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Special instructions..."
              rows={2}
            />
            {!activeCallId ? (
              <Button onClick={startCall} disabled={!callerPhone.trim()}>
                <Phone size={16} /> Start Call
              </Button>
            ) : (
              <Button variant="ghost" onClick={resetCall}>
                <X size={16} /> Cancel Call
              </Button>
            )}
          </div>
        </section>

        {/* ─── Center: Menu Browser ─────────────────────────────────── */}
        <section className="call-center__panel call-center__menu">
          <h2><Search size={18} /> Browse Restaurants</h2>
          <Field
            label="Search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search restaurants..."
          />

          {/* Restaurant list */}
          {!selectedHotelId && (
            <div className="call-center__restaurants">
              {(hotels ?? [])
                .filter((h) => !h.comingSoon)
                .map((hotel) => (
                  <button
                    key={hotel.id}
                    className="call-center__restaurant-card"
                    onClick={() => {
                      setSelectedHotelId(hotel.id);
                      setCart([]);
                    }}
                  >
                    {hotel.image && (
                      <img src={hotel.image} alt={l(hotel)} className="call-center__restaurant-img" />
                    )}
                    <div>
                      <strong>{l(hotel)}</strong>
                      <small>{hotel.address}</small>
                    </div>
                  </button>
                ))}
              {hotels?.length === 0 && (
                <p className="call-center__empty">No restaurants found</p>
              )}
            </div>
          )}

          {/* Menu items of selected restaurant */}
          {selectedHotelId && (
            <>
              <div className="call-center__back">
                <Button variant="ghost" size="sm" onClick={() => setSelectedHotelId(null)}>
                  ← Back to restaurants
                </Button>
              </div>
              <div className="call-center__menu-items">
                {(menuItems ?? []).map((item) => (
                  <div key={item.id} className="call-center__menu-item">
                    {item.image && (
                      <img src={item.image} alt={l(item)} className="call-center__menu-img" />
                    )}
                    <div className="call-center__menu-info">
                      <strong>{l(item)}</strong>
                      <span className="call-center__price">ETB {item.price.toFixed(2)}</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => addToCart(item)}
                      aria-label={`Add ${l(item)}`}
                    >
                      <Plus size={14} />
                    </Button>
                  </div>
                ))}
                {menuItems?.length === 0 && (
                  <p className="call-center__empty">No menu items</p>
                )}
              </div>
            </>
          )}
        </section>

        {/* ─── Right: Order Summary ─────────────────────────────────── */}
        <section className="call-center__panel call-center__summary">
          <h2><ShoppingCart size={18} /> Order Summary</h2>

          {cart.length === 0 ? (
            <p className="call-center__empty">No items added yet</p>
          ) : (
            <div className="call-center__cart">
              {cart.map((item) => (
                <div key={item.menuItemId} className="call-center__cart-item">
                  <div className="call-center__cart-info">
                    <span>{l(item)}</span>
                    <small>ETB {item.price.toFixed(2)} × {item.quantity}</small>
                  </div>
                  <div className="call-center__cart-actions">
                    <button onClick={() => updateQuantity(item.menuItemId, -1)} className="call-center__qty-btn">
                      <Minus size={14} />
                    </button>
                    <span className="call-center__qty">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.menuItemId, 1)} className="call-center__qty-btn">
                      <Plus size={14} />
                    </button>
                    <button onClick={() => removeFromCart(item.menuItemId)} className="call-center__remove-btn">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}

              <div className="call-center__total">
                <strong>Total:</strong>
                <strong>ETB {cartTotal.toFixed(2)}</strong>
              </div>

              {!activeCallId ? (
                <p className="call-center__empty" style={{ padding: "0.5rem 0" }}>
                  Start the call first, then submit the order.
                </p>
              ) : null}
              <Button
                type="button"
                onClick={submitOrder}
                disabled={!activeCallId || cart.length === 0 || submitting}
                className="call-center__submit"
              >
                <Send size={16} /> {submitting ? "Submitting..." : "Submit Order"}
              </Button>
            </div>
          )}
        </section>
      </div>

      {/* ─── Recent Calls ─────────────────────────────────────────── */}
      <section className="call-center__panel call-center__recent">
        <h2><Clock size={18} /> Recent Call Orders</h2>
        <div className="call-center__calls-list">
          {(recentCalls ?? []).map((co) => (
            <div key={co.id} className="call-center__call-row">
              <div className="call-center__call-info">
                <Phone size={14} />
                <strong>{co.callerPhone}</strong>
                {co.callerName && <span>({co.callerName})</span>}
              </div>
              <div className="call-center__call-meta">
                {co.orderNumber && <span>Order #{co.orderNumber}</span>}
                <span
                  className={`call-center__status call-center__status--${co.status}`}
                >
                  {co.status === "draft" && <Clock size={12} />}
                  {co.status === "submitted" && <CheckCircle size={12} />}
                  {co.status === "cancelled" && <XCircle size={12} />}
                  {co.status}
                </span>
                <time>{new Date(co.createdAt).toLocaleTimeString()}</time>
              </div>
            </div>
          ))}
          {recentCalls?.length === 0 && (
            <p className="call-center__empty">No recent calls</p>
          )}
        </div>
      </section>

      {/* Success modal */}
      {showSuccess && (
        <Modal open title="Success" onClose={() => setShowSuccess(false)}>
          <div style={{ textAlign: "center", padding: "2rem" }}>
            <CheckCircle size={48} color="var(--lux-primary)" />
            <h3 style={{ marginTop: "1rem" }}>Order Submitted!</h3>
            <p>The order has been sent to the restaurant kitchen.</p>
          </div>
        </Modal>
      )}

      <style>{`
        .call-center { padding: 1.5rem; max-width: 1600px; margin: 0 auto; }
        .call-center__header {
          display: flex; align-items: center; gap: 0.75rem;
          margin-bottom: 1.5rem; padding-bottom: 1rem;
          border-bottom: 1px solid var(--lux-border);
        }
        .call-center__header h1 { margin: 0; font-size: 1.5rem; }
        .call-center__badge {
          background: var(--lux-primary); color: var(--lux-primary-ink);
          padding: 0.25rem 0.75rem; border-radius: 1rem;
          font-weight: 700; font-size: 0.875rem;
        }
        .call-center__grid {
          display: grid; grid-template-columns: 280px 1fr 320px;
          gap: 1.25rem; margin-bottom: 1.5rem;
        }
        @media (max-width: 1024px) {
          .call-center__grid { grid-template-columns: 1fr; }
        }
        .call-center__panel {
          background: var(--lux-surface);
          border-radius: var(--lux-radius-md);
          padding: 1.25rem;
          box-shadow: var(--lux-shadow);
        }
        .call-center__panel h2 {
          display: flex; align-items: center; gap: 0.5rem;
          font-size: 1rem; margin: 0 0 1rem 0;
          color: var(--lux-text);
        }
        .call-center__form { display: flex; flex-direction: column; gap: 0.75rem; }
        .call-center__restaurants { display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.75rem; max-height: 50vh; overflow-y: auto; }
        .call-center__restaurant-card {
          display: flex; align-items: center; gap: 0.75rem;
          padding: 0.75rem; border-radius: 8px;
          border: 1px solid var(--lux-border);
          cursor: pointer; text-align: left; background: none;
          transition: all 0.15s;
        }
        .call-center__restaurant-card:hover {
          border-color: var(--lux-primary);
          background: var(--lux-primary-soft);
        }
        .call-center__restaurant-card strong { display: block; }
        .call-center__restaurant-card small { color: var(--lux-text-muted); font-size: 0.75rem; }
        .call-center__restaurant-img {
          width: 48px; height: 48px; border-radius: 8px; object-fit: cover;
        }
        .call-center__back { margin-bottom: 0.5rem; }
        .call-center__menu-items { display: flex; flex-direction: column; gap: 0.5rem; max-height: 55vh; overflow-y: auto; }
        .call-center__menu-item {
          display: flex; align-items: center; gap: 0.75rem;
          padding: 0.5rem; border-radius: 8px;
          border: 1px solid var(--lux-border);
        }
        .call-center__menu-img { width: 40px; height: 40px; border-radius: 6px; object-fit: cover; }
        .call-center__menu-info { flex: 1; }
        .call-center__menu-info strong { display: block; font-size: 0.875rem; }
        .call-center__price { color: var(--lux-primary); font-weight: 600; font-size: 0.8rem; }
        .call-center__cart { display: flex; flex-direction: column; gap: 0.5rem; }
        .call-center__cart-item {
          display: flex; justify-content: space-between; align-items: center;
          padding: 0.5rem; border-radius: 8px;
          background: var(--lux-bg);
        }
        .call-center__cart-info span { display: block; font-weight: 500; font-size: 0.875rem; }
        .call-center__cart-info small { color: var(--lux-text-muted); }
        .call-center__cart-actions { display: flex; align-items: center; gap: 0.25rem; }
        .call-center__qty-btn {
          width: 28px; height: 28px; border-radius: 50%;
          border: 1px solid var(--lux-border);
          background: var(--lux-surface); cursor: pointer;
          display: flex; align-items: center; justify-content: center;
        }
        .call-center__qty { min-width: 24px; text-align: center; font-weight: 600; }
        .call-center__remove-btn {
          width: 28px; height: 28px; border-radius: 50%;
          border: none; background: none; cursor: pointer;
          color: var(--lux-badge);
          display: flex; align-items: center; justify-content: center;
        }
        .call-center__total {
          display: flex; justify-content: space-between;
          padding: 0.75rem 0; border-top: 2px solid var(--lux-border);
          font-size: 1.1rem;
        }
        .call-center__submit { width: 100%; margin-top: 0.5rem; }
        .call-center__recent { margin-top: 0; }
        .call-center__calls-list { display: flex; flex-direction: column; gap: 0.5rem; max-height: 300px; overflow-y: auto; }
        .call-center__call-row {
          display: flex; justify-content: space-between; align-items: center;
          padding: 0.6rem 0.75rem; border-radius: 8px;
          background: var(--lux-bg);
        }
        .call-center__call-info { display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; }
        .call-center__call-meta { display: flex; align-items: center; gap: 0.75rem; font-size: 0.8rem; color: var(--lux-text-muted); }
        .call-center__status {
          display: inline-flex; align-items: center; gap: 0.25rem;
          padding: 0.15rem 0.5rem; border-radius: 1rem; font-size: 0.75rem; font-weight: 600;
        }
        .call-center__status--draft { background: var(--lux-warning-soft); color: var(--lux-warning); }
        .call-center__status--submitted { background: var(--lux-success-soft); color: var(--lux-success); }
        .call-center__status--cancelled { background: var(--lux-badge); color: white; }
        .call-center__empty { color: var(--lux-text-muted); text-align: center; padding: 2rem 0; font-size: 0.875rem; }
      `}</style>
    </div>
  );
}
