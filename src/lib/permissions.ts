import type { Role } from "./types";
import { normalizeStaffRole, type StaffRole } from "./staffRole";

export const HOTEL_MODULES = [
  "dashboard",
  "orders",
  "kitchen",
  "menu",
  "rooms",
  "tables",
  "staff",
  "waiter",
  "inventory",
] as const;

export type HotelModule = (typeof HOTEL_MODULES)[number];
export const PERM_ACTIONS = ["read", "create", "update", "delete"] as const;
export type PermAction = (typeof PERM_ACTIONS)[number];
export type StaffPerms = Record<HotelModule, PermAction[]>;

export type AccessActor = {
  role: Role;
  staffRole?: string | null;
  permissions?: string | StaffPerms | null;
};

function unique(actions: PermAction[]) {
  return PERM_ACTIONS.filter((action) => actions.includes(action));
}

export function emptyPerms(): StaffPerms {
  return {
    dashboard: [],
    orders: [],
    kitchen: [],
    menu: [],
    rooms: [],
    tables: [],
    staff: [],
    waiter: [],
    inventory: [],
  };
}

export function allPerms(): StaffPerms {
  return {
    dashboard: [...PERM_ACTIONS],
    orders: [...PERM_ACTIONS],
    kitchen: [...PERM_ACTIONS],
    menu: [...PERM_ACTIONS],
    rooms: [...PERM_ACTIONS],
    tables: [...PERM_ACTIONS],
    staff: [...PERM_ACTIONS],
    waiter: [...PERM_ACTIONS],
    inventory: [...PERM_ACTIONS],
  };
}

function grant(base: StaffPerms, module: HotelModule, actions: PermAction[]) {
  base[module] = unique(["read", ...actions]);
}

export function defaultsForJob(job: StaffRole): StaffPerms {
  const next = emptyPerms();
  if (job === "manager") return allPerms();
  if (job === "chef") {
    grant(next, "dashboard", []);
    grant(next, "orders", []);
    grant(next, "kitchen", ["update"]);
    return next;
  }
  if (job === "waiter") {
    grant(next, "dashboard", []);
    grant(next, "orders", ["update"]);
    grant(next, "tables", []);
    grant(next, "waiter", ["read", "update"]);
    return next;
  }
  if (job === "cashier") {
    grant(next, "dashboard", []);
    grant(next, "orders", ["update"]);
    grant(next, "rooms", ["update"]);
    return next;
  }
  if (job === "rider") return next;
  // general / unknown — basic desk access so staff are not locked out
  grant(next, "dashboard", []);
  grant(next, "orders", ["update"]);
  grant(next, "kitchen", ["update"]);
  grant(next, "menu", []);
  grant(next, "rooms", []);
  grant(next, "tables", []);
  grant(next, "inventory", []);
  return next;
}

export function parsePerms(raw?: string | StaffPerms | null, staffRole?: string | null): StaffPerms {
  const job = normalizeStaffRole(staffRole);
  const fallback = () => defaultsForJob(job);
  let parsed: StaffPerms | null = null;
  if (raw && typeof raw === "object") {
    parsed = normalizePerms(raw);
  } else if (typeof raw === "string" && raw.trim()) {
    try {
      parsed = normalizePerms(JSON.parse(raw) as StaffPerms);
    } catch {
      return fallback();
    }
  }
  if (!parsed) return fallback();
  const hasAny = HOTEL_MODULES.some((module) => parsed![module].length > 0);
  return hasAny ? parsed : fallback();
}

export function normalizePerms(value: Partial<StaffPerms> | null | undefined): StaffPerms {
  const next = emptyPerms();
  for (const module of HOTEL_MODULES) {
    const actions = value?.[module];
    if (!Array.isArray(actions)) continue;
    next[module] = unique(actions.filter((action): action is PermAction => PERM_ACTIONS.includes(action as PermAction)));
    if (next[module].some((action) => action !== "read") && !next[module].includes("read")) {
      next[module] = unique(["read", ...next[module]]);
    }
  }
  return next;
}

export function stringifyPerms(value: StaffPerms) {
  return JSON.stringify(normalizePerms(value));
}

export function isFullAccess(actor: AccessActor) {
  return actor.role === "admin" || actor.role === "hotel_owner";
}

export function hasPerm(actor: AccessActor, module: HotelModule, action: PermAction) {
  if (isFullAccess(actor)) return true;
  if (actor.role !== "hotel_staff") return false;
  return parsePerms(actor.permissions, actor.staffRole)[module].includes(action);
}

export function assertPerm(actor: AccessActor, module: HotelModule, action: PermAction) {
  if (!hasPerm(actor, module, action)) {
    throw Object.assign(new Error("perm.denied"), { status: 403 });
  }
}

export function hrefToModule(href: string): HotelModule | null {
  const [path, query] = href.split("?");
  if (query?.includes("view=kitchen") || path === "/hotel/kitchen") return "kitchen";
  if (path === "/hotel/profile") return null;
  if (path === "/hotel" || path === "/hotel/reviews") return "dashboard";
  if (path === "/hotel/orders") return "orders";
  if (path === "/hotel/menu") return "menu";
  if (path === "/hotel/rooms") return "rooms";
  if (path === "/hotel/tables") return "tables";
  if (path === "/hotel/staff") return "staff";
  if (path === "/hotel/waiter") return "waiter";
  if (path === "/hotel/inventory") return "inventory";
  return null;
}

export function parsePermsBody(value: unknown, staffRole?: string | null): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") return stringifyPerms(parsePerms(value, staffRole));
  if (typeof value === "object") return stringifyPerms(normalizePerms(value as StaffPerms));
  return undefined;
}

export function togglePerm(perms: StaffPerms, module: HotelModule, action: PermAction): StaffPerms {
  const current = perms[module];
  const on = current.includes(action);
  let next = on ? current.filter((item) => item !== action) : [...current, action];
  if (action === "read" && on) next = [];
  else if (action !== "read" && !on) next = unique(["read", ...next]);
  return { ...perms, [module]: unique(next) };
}

/** Drop modules the venue is not allowed to use (admin feature toggles). */
export function clampPermsToModules(perms: StaffPerms, allowed: readonly string[]): StaffPerms {
  const allow = new Set(allowed);
  const next = emptyPerms();
  for (const module of HOTEL_MODULES) {
    next[module] = allow.has(module) ? perms[module] : [];
  }
  return next;
}

export function defaultsForJobInModules(job: StaffRole, allowed: readonly string[]): StaffPerms {
  return clampPermsToModules(defaultsForJob(job), allowed);
}
