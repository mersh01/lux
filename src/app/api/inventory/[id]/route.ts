import { catchRoute, jsonError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { inventoryItemDto } from "@/lib/inventory";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "read");
    const { id } = await ctx.params;

    const item = await prisma.inventoryItem.findUnique({
      where: { id },
      include: {
        category: { select: { name: true, nameAm: true, nameOm: true } },
        logs: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });
    if (!item) return Response.json({ error: "Item not found" }, { status: 404 });
    if (item.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });

    return Response.json({
      ...inventoryItemDto(item),
      logs: item.logs.map((log) => ({
        id: log.id,
        itemId: log.itemId,
        change: log.change,
        reason: log.reason,
        note: log.note,
        actorId: log.actorId,
        createdAt: log.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "update");
    const { id } = await ctx.params;

    const existing = await prisma.inventoryItem.findUnique({ where: { id }, select: { hotelId: true } });
    if (!existing) return Response.json({ error: "Item not found" }, { status: 404 });
    if (existing.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });
    const hotelId = existing.hotelId;

    const body = (await request.json()) as {
      name?: string;
      nameAm?: string;
      nameOm?: string;
      unit?: string;
      categoryId?: string | null;
      minStock?: number;
      costPerUnit?: number;
    };

    if (body.categoryId) {
      const cat = await prisma.inventoryCategory.findFirst({ where: { id: body.categoryId, hotelId } });
      if (!cat) return jsonError("Invalid category for this hotel", 400);
    }

    const item = await prisma.inventoryItem.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.nameAm !== undefined && { nameAm: body.nameAm.trim() }),
        ...(body.nameOm !== undefined && { nameOm: body.nameOm.trim() }),
        ...(body.unit !== undefined && { unit: body.unit }),
        ...(body.categoryId !== undefined && { categoryId: body.categoryId || null }),
        ...(body.minStock !== undefined && { minStock: body.minStock }),
        ...(body.costPerUnit !== undefined && { costPerUnit: body.costPerUnit }),
      },
      include: { category: { select: { name: true, nameAm: true, nameOm: true } } },
    });

    return Response.json(inventoryItemDto(item));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "delete");
    const { id } = await ctx.params;

    const existing = await prisma.inventoryItem.findUnique({ where: { id }, select: { hotelId: true } });
    if (!existing) return Response.json({ error: "Item not found" }, { status: 404 });
    if (existing.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });

    await prisma.inventoryItem.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
