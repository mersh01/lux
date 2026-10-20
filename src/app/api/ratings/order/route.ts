import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(["customer"]);
    const url = new URL(request.url);
    const orderId = url.searchParams.get("orderId");
    if (!orderId) return Response.json({ error: "orderId required" }, { status: 400 });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        customerId: true,
        status: true,
        type: true,
        riderId: true,
        hotelId: true,
        items: { select: { menuItemId: true, name: true, nameAm: true, nameOm: true } },
      },
    });
    if (!order) return Response.json({ error: "Order not found" }, { status: 404 });
    if (order.customerId !== session.id) return Response.json({ error: "Not your order" }, { status: 403 });

    // Fetch item ratings for this order
    const itemRatings = await prisma.menuItemRating.findMany({
      where: { orderId, userId: session.id },
      include: { user: { select: { name: true } } },
    });

    // Fetch rider rating for this order
    const riderRating = order.type === "delivery" && order.riderId
      ? await prisma.riderRating.findUnique({
          where: {
            riderId_userId_orderId: {
              riderId: order.riderId,
              userId: session.id,
              orderId,
            },
          },
          include: { user: { select: { name: true } } },
        })
      : null;

    // Fetch hotel rating
    const hotelRating = await prisma.review.findUnique({
      where: {
        hotelId_userId: {
          hotelId: order.hotelId,
          userId: session.id,
        },
      },
    });

    const ratedItemIds = new Set(itemRatings.map((r) => r.menuItemId));
    const allItemsRated = order.items.every((i) => ratedItemIds.has(i.menuItemId));
    const riderRated = order.type !== "delivery" || !!riderRating;
    const hotelRated = !!hotelRating;

    return Response.json({
      itemRatings: itemRatings.map((r) => ({
        id: r.id,
        menuItemId: r.menuItemId,
        userId: r.userId,
        userName: r.user.name,
        orderId: r.orderId,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      })),
      riderRating: riderRating
        ? {
            id: riderRating.id,
            riderId: riderRating.riderId,
            userId: riderRating.userId,
            userName: riderRating.user.name,
            orderId: riderRating.orderId,
            rating: riderRating.rating,
            comment: riderRating.comment,
            createdAt: riderRating.createdAt.toISOString(),
          }
        : null,
      hotelRating: hotelRating
        ? { rating: hotelRating.rating, comment: hotelRating.comment }
        : null,
      canRate: order.status === "completed" && (!allItemsRated || !riderRated || !hotelRated),
      orderItems: order.items,
      isDelivery: order.type === "delivery",
      riderId: order.riderId,
      hotelId: order.hotelId,
    });
  } catch (error) {
    return catchRoute(error);
  }
}
