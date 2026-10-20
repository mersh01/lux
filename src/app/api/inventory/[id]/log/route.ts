import { catchRoute } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { recordStockChange } from "@/lib/inventory";
import type { NextRequest } from "next/server";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "read");
    const { id } = await ctx.params;

    const item = await prisma.inventoryItem.findUnique({ where: { id }, select: { hotelId: true } });
    if (!item) return Response.json({ error: "Item not found" }, { status: 404 });
    if (item.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });

    const limit = Math.min(Number(new URL(request.url).searchParams.get("limit")) || 50, 200);

    const logs = await prisma.inventoryLog.findMany({
      where: { itemId: id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return Response.json(
      logs.map((log) => ({
        id: log.id,
        itemId: log.itemId,
        change: log.change,
        reason: log.reason,
        note: log.note,
        actorId: log.actorId,
        createdAt: log.createdAt.toISOString(),
      })),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "update");
    const { id } = await ctx.params;

    const item = await prisma.inventoryItem.findUnique({ where: { id }, select: { hotelId: true } });
    if (!item) return Response.json({ error: "Item not found" }, { status: 404 });
    if (item.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });

    const body = (await request.json()) as {
      change?: number;
      reason?: string;
      note?: string;
    };

    if (typeof body.change !== "number" || body.change === 0) {
      return Response.json({ error: "change must be a non-zero number" }, { status: 400 });
    }
    if (!body.reason?.trim()) {
      return Response.json({ error: "reason is required" }, { status: 400 });
    }

    const updated = await recordStockChange({
      itemId: id,
      change: body.change,
      reason: body.reason.trim(),
      note: body.note?.trim(),
      actorId: actor.id,
    });

    return Response.json({
      id: updated.id,
      quantity: updated.quantity,
      lastRestocked: updated.lastRestocked?.toISOString() ?? null,
    });
  } catch (error) {
    return catchRoute(error);
  }
}
