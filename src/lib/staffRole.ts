export const STAFF_ROLES = ["manager", "chef", "waiter", "cashier", "rider", "general"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function normalizeStaffRole(value?: string | null): StaffRole {
  return isStaffRole(value) ? value : "general";
}
