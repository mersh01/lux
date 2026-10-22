export const DEFAULT_SETTINGS = {
  claimRangeKm: 15,
  cityRadiusKm: 40,
  riderPayMin: 35,
  riderPayPercent: 12,
  /** Customer delivery surcharge (%) when the hotel uses Lux platform riders (platform or both). */
  deliveryFeePercent: 10,
  /** Platform-wide switches — intersected with each hotel's accepts* flags for customers. */
  enableDelivery: true,
  enablePickup: true,
  enableDineIn: true,
  /** Product verticals — when off, customers don't see that side of Lux. */
  enableRestaurants: true,
  enableHotels: true,
  /** Promotion pricing — what restaurant owners pay for self-service promotions. */
  promoPricePerDay: 50,
  promoMinDays: 1,
  promoMaxDays: 30,
};

export type PlatformSettings = typeof DEFAULT_SETTINGS;

const NUMBER_KEYS = [
  "claimRangeKm",
  "cityRadiusKm",
  "riderPayMin",
  "riderPayPercent",
  "deliveryFeePercent",
  "promoPricePerDay",
  "promoMinDays",
  "promoMaxDays",
] as const satisfies readonly (keyof PlatformSettings)[];

const BOOL_KEYS = [
  "enableDelivery",
  "enablePickup",
  "enableDineIn",
  "enableRestaurants",
  "enableHotels",
] as const satisfies readonly (keyof PlatformSettings)[];

const KEYS = [...NUMBER_KEYS, ...BOOL_KEYS] as const;

let cache: { at: number; value: PlatformSettings } | null = null;

function parseBool(raw: string) {
  const v = raw.trim().toLowerCase();
  if (v === "0" || v === "false" || v === "no" || v === "off") return false;
  if (v === "1" || v === "true" || v === "yes" || v === "on") return true;
  return null;
}

export function getSettingsSync(): PlatformSettings {
  return cache?.value ?? DEFAULT_SETTINGS;
}

export async function getSettings() {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const { prisma } = await import("./prisma");
  const rows = await prisma.setting.findMany();
  const next = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    const key = row.key as keyof PlatformSettings;
    if (!(KEYS as readonly string[]).includes(key)) continue;
    if ((BOOL_KEYS as readonly string[]).includes(key)) {
      const parsed = parseBool(row.value);
      if (parsed != null) (next as Record<string, unknown>)[key] = parsed;
      continue;
    }
    const value = Number(row.value);
    if (Number.isFinite(value) && value > 0) {
      (next as unknown as Record<string, number>)[key] = value;
    }
  }
  cache = { at: Date.now(), value: next };
  return next;
}

export function setSettingsCache(value: PlatformSettings) {
  cache = { at: Date.now(), value };
}

export function riderPayAmount(total: number, settings: PlatformSettings = getSettingsSync()) {
  return Math.max(settings.riderPayMin, Math.round(total * (settings.riderPayPercent / 100)));
}

/** Hotels that use Lux platform riders (not in-house-only). */
export function usesPlatformDelivery(deliveryMode?: string | null) {
  const mode = deliveryMode || "both";
  return mode === "platform" || mode === "both";
}

/** Extra amount the customer pays for Lux platform delivery (0 for in-house hotels). */
export function platformDeliveryFee(
  itemsTotal: number,
  fulfillment: string,
  deliveryMode?: string | null,
  settings: PlatformSettings = getSettingsSync(),
) {
  if (fulfillment !== "delivery" || !usesPlatformDelivery(deliveryMode)) return 0;
  const pct = settings.deliveryFeePercent;
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return Math.round(itemsTotal * (pct / 100));
}

export function parseSettingsBody(body: Record<string, unknown>) {
  const next = { ...DEFAULT_SETTINGS };
  for (const key of NUMBER_KEYS) {
    const raw = body[key];
    const value = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      throw Object.assign(new Error(`settings.invalid`), { status: 400 });
    }
    next[key] = value;
  }
  for (const key of BOOL_KEYS) {
    const raw = body[key];
    if (typeof raw === "boolean") next[key] = raw;
    else if (typeof raw === "number") next[key] = raw !== 0;
    else if (typeof raw === "string") {
      const parsed = parseBool(raw);
      if (parsed == null) throw Object.assign(new Error("settings.invalid"), { status: 400 });
      next[key] = parsed;
    } else if (raw != null) {
      throw Object.assign(new Error("settings.invalid"), { status: 400 });
    }
  }
  if (
    next.claimRangeKm > 80 ||
    next.cityRadiusKm > 120 ||
    next.riderPayPercent > 50 ||
    next.deliveryFeePercent > 50 ||
    next.promoMaxDays > 365 ||
    next.promoMinDays > next.promoMaxDays
  ) {
    throw Object.assign(new Error("settings.invalid"), { status: 400 });
  }
  if (!next.enableDelivery && !next.enablePickup && !next.enableDineIn) {
    throw Object.assign(new Error("settings.needOneFulfill"), { status: 400 });
  }
  if (!next.enableRestaurants && !next.enableHotels) {
    throw Object.assign(new Error("settings.needOneVertical"), { status: 400 });
  }
  return next;
}
