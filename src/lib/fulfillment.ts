export const ORDER_TYPES = ["delivery", "pickup", "dine-in"] as const;
export type Fulfillment = (typeof ORDER_TYPES)[number];

export const DELIVERY_MODES = ["platform", "inhouse", "both"] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

export type FulfillFlags = {
  delivery: boolean;
  pickup: boolean;
  "dine-in": boolean;
};

export function isOrderType(value: unknown): value is Fulfillment {
  return typeof value === "string" && (ORDER_TYPES as readonly string[]).includes(value);
}

export function hotelFulfillFlags(hotel: {
  acceptsDelivery?: boolean | null;
  acceptsPickup?: boolean | null;
  acceptsDineIn?: boolean | null;
}): FulfillFlags {
  return {
    delivery: hotel.acceptsDelivery !== false,
    pickup: hotel.acceptsPickup !== false,
    "dine-in": hotel.acceptsDineIn !== false,
  };
}

/** Intersection of hotel (and cart-line) flags — all must allow a type. */
export function intersectFulfillFlags(list: FulfillFlags[]): FulfillFlags {
  if (list.length === 0) {
    return { delivery: false, pickup: false, "dine-in": false };
  }
  return list.reduce(
    (acc, row) => ({
      delivery: acc.delivery && row.delivery,
      pickup: acc.pickup && row.pickup,
      "dine-in": acc["dine-in"] && row["dine-in"],
    }),
    { delivery: true, pickup: true, "dine-in": true } as FulfillFlags,
  );
}

/**
 * Order types a customer may pick.
 * - Hotel ∩ platform
 * - Multi-restaurant carts cannot dine-in
 * - QR / table session: delivery off (takeaway or dine-in only)
 */
export function availableOrderTypes(opts: {
  hotelFlags: FulfillFlags;
  platform: { enableDelivery: boolean; enablePickup: boolean; enableDineIn: boolean };
  restaurantCount?: number;
  tableSession?: boolean;
}): Fulfillment[] {
  const { hotelFlags, platform, restaurantCount = 1, tableSession = false } = opts;
  const types: Fulfillment[] = [];
  if (!tableSession && hotelFlags.delivery && platform.enableDelivery) types.push("delivery");
  if (hotelFlags.pickup && platform.enablePickup) types.push("pickup");
  if (hotelFlags["dine-in"] && platform.enableDineIn && restaurantCount === 1) types.push("dine-in");
  return types;
}

export function defaultOrderType(types: Fulfillment[], prefer?: Fulfillment | null): Fulfillment | null {
  if (!types.length) return null;
  if (prefer && types.includes(prefer)) return prefer;
  return types[0];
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

// ─── Assignment Mode ──────────────────────────────────────────────────────────

export const ASSIGNMENT_MODES = ["self_claim", "manual_assign", "both"] as const;
export type AssignmentMode = (typeof ASSIGNMENT_MODES)[number];

export function isAssignmentMode(value: unknown): value is AssignmentMode {
  return typeof value === "string" && (ASSIGNMENT_MODES as readonly string[]).includes(value);
}

/**
 * Check if a hotel allows manual rider assignment by staff.
 */
export function canHotelAssignRider(
  hotel: { assignmentMode?: string | null },
): boolean {
  const mode = hotel.assignmentMode || "both";
  return mode === "manual_assign" || mode === "both";
}

/**
 * Check if riders can self-claim orders from this hotel.
 */
export function canRiderSelfClaim(
  hotel: { assignmentMode?: string | null },
): boolean {
  const mode = hotel.assignmentMode || "both";
  return mode === "self_claim" || mode === "both";
}
