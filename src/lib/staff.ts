import type { Role } from "./types";
import { hrefToModule, hasPerm, type AccessActor } from "./permissions";
import { isStaffRole, normalizeStaffRole, STAFF_ROLES, type StaffRole } from "./staffRole";

export { STAFF_ROLES, isStaffRole, normalizeStaffRole };
export type { StaffRole };

type Actor = AccessActor & { role: Role };

export function canManageTeam(actor: Actor) {
  return hasPerm(actor, "staff", "read");
}

export function canEditMenu(actor: Actor) {
  return hasPerm(actor, "menu", "update") || hasPerm(actor, "menu", "create");
}

export function canEditRooms(actor: Actor) {
  return hasPerm(actor, "rooms", "update") || hasPerm(actor, "rooms", "create");
}

export function canEditHotelOps(actor: Actor) {
  return hasPerm(actor, "tables", "update") || hasPerm(actor, "dashboard", "update");
}

export function canCook(actor: Actor) {
  return hasPerm(actor, "kitchen", "update");
}

export function canServe(actor: Actor) {
  return hasPerm(actor, "orders", "update");
}

export function canSeeHotelNav(actor: Actor, href: string) {
  const module = hrefToModule(href);
  if (!module) return actor.role === "admin" || actor.role === "hotel_owner";
  return hasPerm(actor, module, "read");
}
