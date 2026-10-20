import { catchRoute } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "update");
    const { id } = await ctx.params;

    const existing = await prisma.inventoryCategory.findUnique({ where: { id }, select: { hotelId: true } });
    if (!existing) return Response.json({ error: "Category not found" }, { status: 404 });
    if (existing.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });

    const body = (await request.json()) as { name?: string; nameAm?: string; nameOm?: string };

    const category = await prisma.inventoryCategory.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.nameAm !== undefined && { nameAm: body.nameAm.trim() }),
        ...(body.nameOm !== undefined && { nameOm: body.nameOm.trim() }),
      },
    });

    return Response.json({ id: category.id, name: category.name, nameAm: category.nameAm, nameOm: category.nameOm });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "delete");
    const { id } = await ctx.params;

    const existing = await prisma.inventoryCategory.findUnique({ where: { id }, select: { hotelId: true } });
    if (!existing) return Response.json({ error: "Category not found" }, { status: 404 });
    if (existing.hotelId !== actor.assignedHotelId) return Response.json({ error: "Not allowed" }, { status: 403 });

    await prisma.inventoryCategory.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
