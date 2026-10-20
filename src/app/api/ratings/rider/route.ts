import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const riderId = url.searchParams.get("riderId");
    if (!riderId) return Response.json({ error: "riderId required" }, { status: 400 });

    const [stats, ratings] = await Promise.all([
      prisma.riderRating.aggregate({
        where: { riderId },
        _avg: { rating: true },
        _count: { rating: true },
      }),
      prisma.riderRating.findMany({
        where: { riderId },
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
        riderId: r.riderId,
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
      riderId?: string;
      orderId?: string;
      rating?: number;
      comment?: string;
    };

    if (!body.riderId || !body.orderId) {
      return Response.json({ error: "riderId and orderId required" }, { status: 400 });
    }
    if (typeof body.rating !== "number" || body.rating < 1 || body.rating > 5) {
      return Response.json({ error: "Rating must be 1-5" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: body.orderId },
      select: { customerId: true, status: true, type: true, riderId: true },
    });
    if (!order) return Response.json({ error: "Order not found" }, { status: 404 });
    if (order.customerId !== session.id) return Response.json({ error: "Not your order" }, { status: 403 });
    if (order.status !== "completed") return Response.json({ error: "Order not completed" }, { status: 400 });
    if (order.type !== "delivery") return Response.json({ error: "Not a delivery order" }, { status: 400 });
    if (order.riderId !== body.riderId) return Response.json({ error: "Rider mismatch" }, { status: 400 });

    const rating = await prisma.riderRating.upsert({
      where: {
        riderId_userId_orderId: {
          riderId: body.riderId,
          userId: session.id,
          orderId: body.orderId,
        },
      },
      update: { rating: body.rating, comment: body.comment?.trim() || "" },
      create: {
        riderId: body.riderId,
        userId: session.id,
        orderId: body.orderId,
        rating: body.rating,
        comment: body.comment?.trim() || "",
      },
    });

    return Response.json({ id: rating.id, rating: rating.rating });
  } catch (error) {
    return catchRoute(error);
  }
}
