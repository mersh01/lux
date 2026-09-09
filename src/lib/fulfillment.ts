export const ORDER_TYPES = ["delivery", "pickup", "dine-in"] as const;
export type Fulfillment = (typeof ORDER_TYPES)[number];

export const DELIVERY_MODES = ["platform", "inhouse", "both"] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

export function isOrderType(value: unknown): value is Fulfillment {
  return typeof value === "string" && (ORDER_TYPES as readonly string[]).includes(value);
}

export function isDeliveryMode(value: unknown): value is DeliveryMode {
  return typeof value === "string" && (DELIVERY_MODES as readonly string[]).includes(value);
}

export function hotelNextStatus(
  status: string,
  type: string,
  payment?: { paymentMethod?: string; paymentStatus?: string },
) {
  if (status === "pending") {
    const method = payment?.paymentMethod || "cash";
    const pay = payment?.paymentStatus || "unpaid";
    if (method !== "cash" && pay !== "paid") return null;
    return "preparing" as const;
  }
  if (status === "preparing") return "ready" as const;
  if (status === "ready" && (type === "pickup" || type === "dine-in")) return "completed" as const;
  return null;
}

export function needsRider(type: string) {
  return type === "delivery";
}

export function canRiderServeHotel(
  riderHotelId: string | null | undefined,
  hotel: { id: string; deliveryMode?: string | null },
) {
  const mode = hotel.deliveryMode || "both";
  if (mode === "inhouse") return Boolean(riderHotelId && riderHotelId === hotel.id);
  if (mode === "platform") return !riderHotelId;
  return !riderHotelId || riderHotelId === hotel.id;
}
