import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const menuItemId = url.searchParams.get("menuItemId");
    if (!menuItemId) return Response.json({ error: "menuItemId required" }, { status: 400 });

    const [stats, ratings] = await Promise.all([
      prisma.menuItemRating.aggregate({
        where: { menuItemId },
        _avg: { rating: true },
        _count: { rating: true },
      }),
      prisma.menuItemRating.findMany({
        where: { menuItemId },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    const average = stats._avg.rating != null ? Number(stats._avg.rating.toFixed(1)) : 0;
    const count = stats._count.rating ?? 0;

    return Response.json({
      ratings: ratings.map((r) => ({
        id: r.id,
        menuItemId: r.menuItemId,
        userId: r.userId,
        userName: r.user.name,
        orderId: r.orderId,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      })),
      average,
      count,
    });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as {
      menuItemId?: string;
      orderId?: string;
      rating?: number;
      comment?: string;
    };

    if (!body.menuItemId) {
      return Response.json({ error: "menuItemId required" }, { status: 400 });
    }
    if (typeof body.rating !== "number" || body.rating < 1 || body.rating > 5) {
      return Response.json({ error: "Rating must be 1-5" }, { status: 400 });
    }

    let orderId = body.orderId?.trim() || "";
    if (orderId) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { customerId: true, status: true, items: { select: { menuItemId: true } } },
      });
      if (!order) return Response.json({ error: "Order not found" }, { status: 404 });
      if (order.customerId !== session.id) return Response.json({ error: "Not your order" }, { status: 403 });
      if (order.status !== "completed") return Response.json({ error: "Order not completed" }, { status: 400 });
      if (!order.items.some((i) => i.menuItemId === body.menuItemId)) {
        return Response.json({ error: "Item not in this order" }, { status: 400 });
      }
    } else {
      const order = await prisma.order.findFirst({
        where: {
          customerId: session.id,
          status: "completed",
          items: { some: { menuItemId: body.menuItemId } },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (!order) return Response.json({ error: "reviews.needOrder" }, { status: 400 });
      orderId = order.id;
    }

    const rating = await prisma.menuItemRating.upsert({
      where: {
        menuItemId_userId_orderId: {
          menuItemId: body.menuItemId,
          userId: session.id,
          orderId,
        },
      },
      update: { rating: body.rating, comment: body.comment?.trim() || "" },
      create: {
        menuItemId: body.menuItemId,
        userId: session.id,
        orderId,
        rating: body.rating,
        comment: body.comment?.trim() || "",
      },
    });

    return Response.json({ id: rating.id, rating: rating.rating });
  } catch (error) {
    return catchRoute(error);
  }
}
