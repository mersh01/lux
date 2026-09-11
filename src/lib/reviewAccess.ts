import { prisma } from "@/lib/prisma";

export async function reviewEligibility(userId: string, hotelId: string) {
  const [existing, order, stay] = await Promise.all([
    prisma.review.findUnique({
      where: { hotelId_userId: { hotelId, userId } },
      select: { id: true },
    }),
    prisma.order.findFirst({
      where: { customerId: userId, hotelId, status: "completed" },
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
  };
}
