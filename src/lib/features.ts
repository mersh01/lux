/**
 * Feature Toggle System
 *
 * Admin sets which modules each venue sees in its sidebar.
 * Owners cannot re-enable modules; staff permissions are limited to that set.
 */

export const ALL_FEATURES = [
  "menu",
  "orders",
  "kitchen",
  "rooms",
  "tables",
  "staff",
  "inventory",
  "reviews",
  "promotions",
  "waiter",
  "call_orders",
] as const;

export type Feature = (typeof ALL_FEATURES)[number];

/** Features that cannot be disabled — they are core to the platform */
export const CORE_FEATURES: Feature[] = ["menu", "orders"];

/** Human-readable labels for each feature */
export const FEATURE_LABELS: Record<Feature, { en: string; am: string; om: string; description: string }> = {
  menu:        { en: "Menu Management",   am: "ምናሌ አስተዳደር",    om: "Bulchiinsa Nyaataa",     description: "Create and manage food items" },
  orders:      { en: "Order Management",  am: "ትዕዛዝ አስተዳደር",   om: "Bulchiinsa Ajajaa",      description: "Receive and process customer orders" },
  kitchen:     { en: "Kitchen Display",   am: "የወጥ ቤት ማሳያ",    om: "Agarsiisa Kushiinaa",    description: "Kitchen ticket board for chefs" },
  rooms:       { en: "Room Management",   am: "ክፍል አስተዳደር",    om: "Bulchiinsa Kutaa",       description: "Hotel rooms and bookings" },
  tables:      { en: "Table & QR",        am: "ጠረጴዛ እና QR",    om: "Minjaala fi QR",         description: "Dining tables and QR code ordering" },
  staff:       { en: "Staff Management",  am: "ሰራተኛ አስተዳደር",   om: "Bulchiinsa Hojjettootaa", description: "Manage restaurant staff and roles" },
  inventory:   { en: "Inventory",         am: "ክምችት",           om: "Kuusaa",                 description: "Track raw materials and supplies" },
  reviews:     { en: "Reviews & Ratings", am: "ግምገማዎች",         om: "Gamaaggamoota",          description: "Customer reviews and ratings" },
  promotions:  { en: "Promotions",        am: "ማስታወቂያዎች",       om: "Beeksisa",               description: "Create and manage promotions" },
  waiter:      { en: "Waiter Dashboard",  am: "የአስተናጋጅ ዳሽቦርድ",  om: "Daashboordii Tajaajiltuu", description: "Dedicated waiter interface for dine-in" },
  call_orders: { en: "Call Orders",       am: "የስልክ ትዕዛዝ",     om: "Ajaja Bilbilaa",         description: "Accept orders via phone calls" },
};

/**
 * Parse the enabledFeatures JSON string from a Hotel record.
 * Missing / empty → all features on (backwards compatible).
 * Always includes core features.
 */
export function parseFeatures(enabledJson?: string | null): Feature[] {
  if (!enabledJson || !enabledJson.trim()) return [...ALL_FEATURES];
  try {
    const parsed = JSON.parse(enabledJson);
    if (!Array.isArray(parsed)) return [...ALL_FEATURES];
    const valid = parsed.filter((f): f is Feature =>
      typeof f === "string" && (ALL_FEATURES as readonly string[]).includes(f),
    );
    for (const core of CORE_FEATURES) {
      if (!valid.includes(core)) valid.push(core);
    }
    return valid.length ? valid : [...ALL_FEATURES];
  } catch {
    return [...ALL_FEATURES];
  }
}

/** Customer-facing: venue offers food ordering. */
export function venueOffersFood(hotel: { kind?: string | null }) {
  return hotel.kind !== "hotel";
}

/** Customer-facing: venue offers stays / room booking. */
export function venueOffersStay(hotel: { kind?: string | null; enabledFeatures?: string | string[] | null }) {
  if (hotel.kind === "restaurant") return false;
  const features = Array.isArray(hotel.enabledFeatures)
    ? hotel.enabledFeatures
    : parseFeatures(hotel.enabledFeatures);
  return features.includes("rooms");
}

/**
 * Check if a specific feature is enabled for a hotel.
 */
export function hasFeature(
  hotel: { enabledFeatures?: string | null },
  feature: Feature,
): boolean {
  if (CORE_FEATURES.includes(feature)) return true;
  return parseFeatures(hotel.enabledFeatures).includes(feature);
}

/**
 * Serialize feature list to JSON for storage.
 */
export function stringifyFeatures(features: Feature[]): string {
  const unique = [...new Set([...CORE_FEATURES, ...features])];
  return JSON.stringify(unique);
}

/**
 * Toggle a feature on or off. Core features cannot be disabled.
 */
export function toggleFeature(current: Feature[], feature: Feature): Feature[] {
  if (CORE_FEATURES.includes(feature)) return current;
  const has = current.includes(feature);
  if (has) {
    return current.filter((f) => f !== feature);
  }
  return [...current, feature];
}

/**
 * Map a feature to the corresponding hotel module path segment.
 * Used to dynamically build navigation items.
 */
export function featureToPath(feature: Feature): string | null {
  const map: Partial<Record<Feature, string>> = {
    menu: "/hotel/menu",
    orders: "/hotel/orders",
    kitchen: "/hotel/kitchen",
    rooms: "/hotel/rooms",
    tables: "/hotel/tables",
    staff: "/hotel/staff",
    inventory: "/hotel/inventory",
    reviews: "/hotel/reviews",
    waiter: "/hotel/waiter",
    promotions: "/hotel/promotions",
  };
  return map[feature] ?? null;
}

/** Which feature a hotel nav href requires (null = always allowed). */
export function pathRequiresFeature(href: string): Feature | null {
  const [path, query] = href.split("?");
  if (query?.includes("view=kitchen") || path === "/hotel/kitchen") return "kitchen";
  if (path === "/hotel/menu") return "menu";
  if (path === "/hotel/orders") return "orders";
  if (path === "/hotel/rooms") return "rooms";
  if (path === "/hotel/tables") return "tables";
  if (path === "/hotel/staff") return "staff";
  if (path === "/hotel/inventory") return "inventory";
  if (path === "/hotel/reviews") return "reviews";
  if (path === "/hotel/waiter") return "waiter";
  if (path === "/hotel/promotions") return "promotions";
  return null;
}

/** Staff permission modules that map to a venue feature (dashboard is always available). */
export const FEATURE_TO_MODULE: Partial<Record<Feature, string>> = {
  menu: "menu",
  orders: "orders",
  kitchen: "kitchen",
  rooms: "rooms",
  tables: "tables",
  staff: "staff",
  inventory: "inventory",
  waiter: "waiter",
};

/** Modules an owner may grant staff, based on admin-enabled features. */
export function staffModulesForFeatures(features: Feature[]): string[] {
  const modules = new Set<string>(["dashboard"]);
  for (const feature of features) {
    const module = FEATURE_TO_MODULE[feature];
    if (module) modules.add(module);
  }
  return [...modules];
}

/** Customer list visibility: platform verticals ∩ venue kind/features. */
export function venueVisibleToCustomer(
  hotel: { kind?: string | null; enabledFeatures?: string | string[] | null },
  platform: { enableRestaurants?: boolean; enableHotels?: boolean },
) {
  const food = venueOffersFood(hotel) && platform.enableRestaurants !== false;
  const stay = venueOffersStay(hotel) && platform.enableHotels !== false;
  return food || stay;
}
