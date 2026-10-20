import { prisma } from "@/lib/prisma";

/**
 * A dish counts as ordered (for likes) when the customer has a non-cancelled
 * order line that is paid, cash, or already past payment into the kitchen flow.
 * Chapa-paid tickets often stay status "pending" until prep starts.
 */
export async function orderedMenuItemIds(userId: string, menuItemIds: string[]) {
  if (!menuItemIds.length) return new Set<string>();
  const rows = await prisma.orderItem.findMany({
    where: {
      menuItemId: { in: menuItemIds },
      order: {
        customerId: userId,
        status: { not: "cancelled" },
        OR: [
          { paymentStatus: "paid" },
          { paymentMethod: "cash" },
          { status: { in: ["preparing", "ready", "delivering", "completed"] } },
        ],
      },
    },
    select: { menuItemId: true },
    distinct: ["menuItemId"],
  });
  return new Set(rows.map((row) => row.menuItemId));
}

export async function hasOrderedMenuItem(userId: string, menuItemId: string) {
  const ids = await orderedMenuItemIds(userId, [menuItemId]);
  return ids.has(menuItemId);
}
