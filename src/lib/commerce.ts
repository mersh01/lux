import { haversineKm, hasCoords } from "./geo";
import { riderPayAmount } from "./settings";
import type { Hotel, OrderStatus } from "./types";

export const ORDER_FLOW: OrderStatus[] = ["pending", "preparing", "ready", "delivering", "completed"];
export const MAX_CART_QTY = 20;

export function kitchenNext(status: string): OrderStatus | null {
  if (status === "pending") return "preparing";
  if (status === "preparing") return "ready";
  return null;
}

export function riderPay(total: number) {
  return riderPayAmount(total);
}

export function nextStatus(status: string): OrderStatus | null {
  const index = ORDER_FLOW.indexOf(status as OrderStatus);
  if (index < 0 || index >= ORDER_FLOW.length - 1) return null;
  return ORDER_FLOW[index + 1];
}

export function searchText(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

export function sortHotels(
  hotels: Hotel[],
  sort: string,
  dir: string,
  from?: { lat?: number | null; lng?: number | null } | null,
) {
  const scored = hotels.map((hotel) => {
    const distance =
      hasCoords(from) && hasCoords(hotel)
        ? haversineKm({ lat: from.lat!, lng: from.lng! }, { lat: hotel.lat!, lng: hotel.lng! })
        : Number.POSITIVE_INFINITY;
    return {
      hotel,
      distance,
      famous: hotel.popularity ?? 0,
      rating: hotel.rating,
    };
  });
  const field = sort === "distance" ? "distance" : sort === "rating" ? "rating" : "famous";
  const sign = dir === "asc" ? 1 : -1;
  scored.sort((a, b) => {
    const left = a[field];
    const right = b[field];
    if (left === right) return 0;
    if (!Number.isFinite(left)) return 1;
    if (!Number.isFinite(right)) return -1;
    return (left - right) * sign;
  });
  return scored.map((row) => row.hotel);
}
