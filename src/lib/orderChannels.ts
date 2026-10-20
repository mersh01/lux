/**
 * Where customers can place food orders for a venue,
 * and which channel an order actually came from.
 */

export const ALL_ORDER_CHANNELS = ["web", "app", "qr", "bot"] as const;
export type OrderChannel = (typeof ALL_ORDER_CHANNELS)[number];
/** Same set — source is which channel placed the order. */
export type OrderSource = OrderChannel;

const DEFAULT_CHANNELS: OrderChannel[] = [...ALL_ORDER_CHANNELS];

export const ORDER_CHANNEL_META: Record<
  OrderChannel,
  { en: string; am: string; om: string; description: string }
> = {
  web: {
    en: "Customer web app",
    am: "የደንበኛ ድር መተግበሪያ",
    om: "Appii weebii maamilaa",
    description: "Signed-in customers ordering from the Lux website",
  },
  app: {
    en: "Mobile app",
    am: "ሞባይል መተግበሪያ",
    om: "Appii moobaayila",
    description: "Orders from the Lux mobile app",
  },
  qr: {
    en: "Table QR",
    am: "የጠረጴዛ QR",
    om: "QR minjaalaa",
    description: "Guests scanning a table QR code",
  },
  bot: {
    en: "Telegram bot",
    am: "ቴሌግራም ቦት",
    om: "Bootii Teeleegiraama",
    description: "Orders placed through the Lux Telegram bot",
  },
};

export function parseOrderChannels(raw?: string | string[] | null): OrderChannel[] {
  if (Array.isArray(raw)) {
    const valid = raw.filter((c): c is OrderChannel =>
      (ALL_ORDER_CHANNELS as readonly string[]).includes(c),
    );
    return valid.length ? [...new Set(valid)] : [...DEFAULT_CHANNELS];
  }
  if (!raw?.trim()) return [...DEFAULT_CHANNELS];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_CHANNELS];
    const valid = parsed.filter((c): c is OrderChannel =>
      typeof c === "string" && (ALL_ORDER_CHANNELS as readonly string[]).includes(c),
    );
    return valid.length ? [...new Set(valid)] : [...DEFAULT_CHANNELS];
  } catch {
    return [...DEFAULT_CHANNELS];
  }
}

export function stringifyOrderChannels(channels: OrderChannel[]): string {
  const unique = [...new Set(channels.filter((c) => (ALL_ORDER_CHANNELS as readonly string[]).includes(c)))];
  return JSON.stringify(unique.length ? unique : DEFAULT_CHANNELS);
}

export function hotelAcceptsChannel(
  hotel: { orderChannels?: string | string[] | null },
  channel: OrderChannel,
) {
  return parseOrderChannels(hotel.orderChannels).includes(channel);
}

/** Visible on customer home / search when web or app ordering is on. */
export function hotelAcceptsCustomerBrowse(hotel: { orderChannels?: string | string[] | null }) {
  const channels = parseOrderChannels(hotel.orderChannels);
  return channels.includes("web") || channels.includes("app");
}

export function isOrderChannel(value: unknown): value is OrderChannel {
  return typeof value === "string" && (ALL_ORDER_CHANNELS as readonly string[]).includes(value);
}

/**
 * Resolve order source from table session + client hints.
 * QR wins when a table token is present.
 */
export function resolveOrderSource(input: {
  tableToken?: string | null;
  headerClient?: string | null;
  bodySource?: string | null;
}): OrderSource {
  if (input.tableToken?.trim()) return "qr";
  const raw = (input.headerClient || input.bodySource || "").trim().toLowerCase();
  if (raw === "app" || raw === "mobile" || raw === "flutter") return "app";
  if (raw === "bot" || raw === "telegram") return "bot";
  if (raw === "qr") return "qr";
  return "web";
}

export function normalizeChannelsBody(value: unknown): OrderChannel[] | undefined {
  if (value == null) return undefined;
  if (!Array.isArray(value)) return undefined;
  const valid = value.filter(isOrderChannel);
  return valid.length ? [...new Set(valid)] : [];
}
