import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(["admin", "operator"]);
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const limit = Math.min(Number(url.searchParams.get("limit")) || 50, 100);

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (session.role === "operator") where.operatorId = session.id;

    const callOrders = await prisma.callOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        operator: { select: { name: true } },
        order: { select: { number: true, status: true, total: true } },
      },
    });

    return Response.json(
      callOrders.map((co) => ({
        id: co.id,
        callerPhone: co.callerPhone,
        callerName: co.callerName,
        operatorId: co.operatorId,
        operatorName: co.operator.name,
        orderId: co.orderId,
        status: co.status,
        notes: co.notes,
        deliveryAddress: co.deliveryAddress,
        deliveryLat: co.deliveryLat,
        deliveryLng: co.deliveryLng,
        createdAt: co.createdAt.toISOString(),
        updatedAt: co.updatedAt.toISOString(),
        orderNumber: co.order?.number,
        orderStatus: co.order?.status,
      })),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["admin", "operator"]);
    const body = (await request.json()) as {
      callerPhone?: string;
      callerName?: string;
      notes?: string;
      deliveryAddress?: string;
      deliveryLat?: number;
      deliveryLng?: number;
    };

    if (!body.callerPhone?.trim()) {
      return Response.json({ error: "Caller phone number is required" }, { status: 400 });
    }

    const callOrder = await prisma.callOrder.create({
      data: {
        callerPhone: body.callerPhone.trim(),
        callerName: body.callerName?.trim() || "",
        operatorId: session.id,
        notes: body.notes?.trim() || "",
        deliveryAddress: body.deliveryAddress?.trim() || "",
        deliveryLat: body.deliveryLat || 0,
        deliveryLng: body.deliveryLng || 0,
      },
    });

    return Response.json({
      id: callOrder.id,
      callerPhone: callOrder.callerPhone,
      callerName: callOrder.callerName,
      operatorId: callOrder.operatorId,
      status: callOrder.status,
      createdAt: callOrder.createdAt.toISOString(),
    });
  } catch (error) {
    return catchRoute(error);
  }
}
