"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Star, Truck, UtensilsCrossed, Send } from "lucide-react";
import type { Order } from "@/lib/types";

type ItemRating = { menuItemId: string; rating: number; comment: string };
type Props = {
  orderId: string;
  order: Order;
  onClose: () => void;
  onSubmit: () => void;
};

function Stars({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="rate-stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`rate-star ${n <= value ? "rate-star--filled" : ""}`}
          onClick={() => onChange(n)}
        >
          <Star size={22} fill={n <= value ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

export function RateOrderModal({ orderId, order, onClose, onSubmit }: Props) {
  const [itemRatings, setItemRatings] = useState<ItemRating[]>(
    order.items.map((item) => ({
      menuItemId: item.menuItemId,
      rating: 0,
      comment: "",
    })),
  );
  const [riderRating, setRiderRating] = useState(0);
  const [riderComment, setRiderComment] = useState("");
  const [hotelRating, setHotelRating] = useState(0);
  const [hotelComment, setHotelComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(0); // 0=items, 1=rider, 2=hotel

  const isDelivery = order.type === "delivery" && order.riderId;
  const totalSteps = isDelivery ? 3 : 2;

  const updateItemRating = (menuItemId: string, field: "rating" | "comment", value: number | string) => {
    setItemRatings((prev) =>
      prev.map((r) => (r.menuItemId === menuItemId ? { ...r, [field]: value } : r)),
    );
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      // Submit item ratings
      for (const ir of itemRatings) {
        if (ir.rating > 0) {
          await api("/api/ratings/item", {
            method: "POST",
            body: JSON.stringify({
              menuItemId: ir.menuItemId,
              orderId,
              rating: ir.rating,
              comment: ir.comment,
            }),
          });
        }
      }

      // Submit rider rating
      if (isDelivery && riderRating > 0) {
        await api("/api/ratings/rider", {
          method: "POST",
          body: JSON.stringify({
            riderId: order.riderId,
            orderId,
            rating: riderRating,
            comment: riderComment,
          }),
        });
      }

      // Submit hotel rating
      if (hotelRating > 0) {
        await api("/api/reviews", {
          method: "POST",
          body: JSON.stringify({
            hotelId: order.hotelId,
            rating: hotelRating,
            comment: hotelComment,
          }),
        });
      }

      onSubmit();
    } catch {
      // handled by api()
    } finally {
      setSubmitting(false);
    }
  };

  const canProceed = () => {
    if (step === 0) return itemRatings.some((r) => r.rating > 0);
    if (step === 1 && isDelivery) return true; // rider rating optional
    return true;
  };

  return (
    <Modal open title={`Rate Order #${order.number}`} onClose={onClose}>
      <div className="rate-modal">

        {/* Progress dots */}
        <div className="rate-modal__progress">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <span
              key={i}
              className={`rate-modal__dot ${i === step ? "rate-modal__dot--active" : ""} ${i < step ? "rate-modal__dot--done" : ""}`}
            />
          ))}
        </div>

        {/* Step 0: Rate food items */}
        {step === 0 && (
          <div className="rate-modal__section">
            <h3><UtensilsCrossed size={18} /> Rate the Food</h3>
            {order.items.map((item) => {
              const ir = itemRatings.find((r) => r.menuItemId === item.menuItemId);
              return (
                <div key={item.menuItemId} className="rate-modal__item">
                  <div className="rate-modal__item-name">
                    <span>{item.quantity}× {item.name}</span>
                  </div>
                  <Stars
                    value={ir?.rating ?? 0}
                    onChange={(v) => updateItemRating(item.menuItemId, "rating", v)}
                  />
                  {(ir?.rating ?? 0) > 0 && (
                    <input
                      className="rate-modal__comment"
                      placeholder="Optional comment..."
                      value={ir?.comment ?? ""}
                      onChange={(e) => updateItemRating(item.menuItemId, "comment", e.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Step 1: Rate rider (delivery only) */}
        {step === 1 && isDelivery && (
          <div className="rate-modal__section">
            <h3><Truck size={18} /> Rate the Delivery</h3>
            <p className="rate-modal__subtitle">
              How was your delivery experience{order.riderName ? ` with ${order.riderName}` : ""}?
            </p>
            <Stars value={riderRating} onChange={setRiderRating} />
            {riderRating > 0 && (
              <input
                className="rate-modal__comment"
                placeholder="Optional comment..."
                value={riderComment}
                onChange={(e) => setRiderComment(e.target.value)}
              />
            )}
          </div>
        )}

        {/* Step 2 (or 1 for non-delivery): Rate restaurant */}
        {step === (isDelivery ? 2 : 1) && (
          <div className="rate-modal__section">
            <h3><Star size={18} /> Rate the Restaurant</h3>
            <p className="rate-modal__subtitle">
              How was your overall experience{order.hotelName ? ` at ${order.hotelName}` : ""}?
            </p>
            <Stars value={hotelRating} onChange={setHotelRating} />
            {hotelRating > 0 && (
              <input
                className="rate-modal__comment"
                placeholder="Optional comment..."
                value={hotelComment}
                onChange={(e) => setHotelComment(e.target.value)}
              />
            )}
          </div>
        )}

        {/* Navigation */}
        <div className="rate-modal__actions">
          {step > 0 && (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button>
          )}
          <div style={{ flex: 1 }} />
          {step < totalSteps - 1 ? (
            <Button onClick={() => setStep(step + 1)} disabled={!canProceed()}>
              Next
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={submitting}>
              <Send size={16} /> {submitting ? "Submitting..." : "Submit Ratings"}
            </Button>
          )}
        </div>
      </div>

      <style>{`
        .rate-modal { padding: 0.5rem 0; max-width: 420px; }
        .rate-modal__title { margin: 0 0 0.75rem; font-size: 1.2rem; }
        .rate-modal__progress {
          display: flex; gap: 0.5rem; justify-content: center; margin-bottom: 1.25rem;
        }
        .rate-modal__dot {
          width: 10px; height: 10px; border-radius: 50%;
          background: var(--lux-border); transition: all 0.2s;
        }
        .rate-modal__dot--active { background: var(--lux-primary); transform: scale(1.3); }
        .rate-modal__dot--done { background: var(--lux-primary); opacity: 0.5; }
        .rate-modal__section h3 {
          display: flex; align-items: center; gap: 0.5rem;
          margin: 0 0 0.75rem; font-size: 1rem;
        }
        .rate-modal__subtitle { color: var(--lux-text-muted); font-size: 0.875rem; margin: 0 0 0.75rem; }
        .rate-modal__item {
          padding: 0.75rem; border-radius: 10px;
          background: var(--lux-bg);
          margin-bottom: 0.75rem;
        }
        .rate-modal__item-name { font-weight: 500; margin-bottom: 0.4rem; }
        .rate-stars { display: flex; gap: 0.25rem; }
        .rate-star {
          background: none; border: none; cursor: pointer;
          color: var(--lux-border); padding: 0.1rem; transition: color 0.15s, transform 0.15s;
        }
        .rate-star:hover { transform: scale(1.15); }
        .rate-star--filled { color: var(--lux-star); }
        .rate-modal__comment {
          width: 100%; margin-top: 0.5rem; padding: 0.5rem;
          border: 1px solid var(--lux-border);
          border-radius: 8px; font-size: 0.85rem;
          background: var(--lux-surface);
        }
        .rate-modal__actions {
          display: flex; gap: 0.5rem; margin-top: 1.25rem;
          padding-top: 1rem; border-top: 1px solid var(--lux-border);
        }
      `}</style>
    </Modal>
  );
}
