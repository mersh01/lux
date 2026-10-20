import { prisma } from "@/lib/prisma";

/** Orders that mean the guest actually used the kitchen / got service underway. */
const REVIEWABLE_ORDER = ["preparing", "ready", "delivering", "completed"] as const;

export async function reviewEligibility(userId: string, hotelId: string) {
  const [existing, order, openOrder, stay] = await Promise.all([
    prisma.review.findUnique({
      where: { hotelId_userId: { hotelId, userId } },
      select: { id: true },
    }),
    prisma.order.findFirst({
      where: { customerId: userId, hotelId, status: { in: [...REVIEWABLE_ORDER] } },
      select: { id: true, status: true },
    }),
    prisma.order.findFirst({
      where: {
        customerId: userId,
        hotelId,
        status: { in: ["pending", "pending_payment"] },
      },
      select: { id: true },
    }),
    prisma.booking.findFirst({
      where: { customerId: userId, hotelId, NOT: { status: "cancelled" } },
      select: { id: true },
    }),
  ]);
  const visited = Boolean(order || stay);
  return {
    visited,
    canCreate: visited && !existing,
    canEdit: Boolean(existing),
    needOrder: !visited && !existing,
    waitingOnOrder: !visited && !existing && Boolean(openOrder),
  };
}
