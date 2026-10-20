import { prisma } from "./prisma";
import { publicUser } from "./auth";
import { cartDto } from "./serializers";

export async function mePayload(userId: string | null) {
  const needsSetup = (await prisma.user.count({ where: { role: "admin" } })) === 0;
  if (!userId) {
    return { user: null, cart: [], cartTotal: 0, activeOrderCount: 0, unreadNotifications: 0, needsSetup };
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return { user: null, cart: [], cartTotal: 0, activeOrderCount: 0, unreadNotifications: 0, needsSetup };
  }
  const cartRows = await prisma.cartItem.findMany({
    where: { userId },
    include: { item: { include: { hotel: { select: { name: true, nameAm: true, nameOm: true } }, _count: { select: { likes: true } } } } },
  });
  const cart = cartRows.map(cartDto);
  const cartTotal = cart.reduce((sum, line) => sum + (line.item?.price ?? 0) * line.quantity, 0);
  const activeWhere =
    user.role === "customer"
      ? {
          customerId: userId,
          status: { notIn: ["completed", "cancelled"] },
          // Unpaid Chapa checkouts are not real orders yet for the customer.
          NOT: { paymentStatus: "pending" },
        }
      : user.role === "delivery"
        ? { riderId: userId, status: "delivering" }
        : user.role === "hotel_owner" || user.role === "hotel_staff"
          ? user.hotelId
            ? { hotelId: user.hotelId, status: { notIn: ["completed", "cancelled"] } }
            : { id: "__none__" }
          : { status: { notIn: ["completed", "cancelled"] } };
  const activeOrderCount = await prisma.order.count({ where: activeWhere });
  const unreadNotifications = await prisma.notification.count({ where: { userId, read: false } });
  return {
    user: publicUser(user),
    cart,
    cartTotal,
    activeOrderCount,
    unreadNotifications,
    needsSetup,
  };
}
