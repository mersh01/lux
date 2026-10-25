import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { requireHotelScope } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { menuDto } from "@/lib/serializers";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const session = await requireSession().catch(() => null);
    const item = await prisma.menuItem.findUnique({
      where: { id },
      include: {
        hotel: { select: { name: true, nameAm: true, nameOm: true, lat: true, lng: true, address: true } },
        _count: { select: { likes: true } },
      },
    });
    if (!item) return jsonError("Item not found", 404);
    const tableToken = new URL(request.url).searchParams.get("table");
    const seated = tableToken
      ? await prisma.diningTable.findFirst({
          where: { token: tableToken, hotelId: item.hotelId, active: true },
          select: { id: true },
        })
      : null;
    const viewer = await viewerPlace(session?.id ?? null);
    if (!seated && !visibleInCity(viewer, item.hotel)) return jsonError("city.blocked", 404);
    const liked = session
      ? Boolean(await prisma.menuLike.findUnique({ where: { userId_menuItemId: { userId: session.id, menuItemId: id } } }))
      : false;
    return Response.json(menuDto(item, liked));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "menu", "update");
    const { id } = await ctx.params;
    const item = await prisma.menuItem.findUnique({ where: { id } });
    if (!item) return jsonError("Item not found", 404);
    await requireHotelScope(session, item.hotelId);
    const body = (await request.json()) as Record<string, unknown>;
    const updated = await prisma.menuItem.update({
      where: { id },
      data: {
        ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
        ...(typeof body.nameAm === "string" ? { nameAm: body.nameAm.trim() } : {}),
        ...(typeof body.nameOm === "string" ? { nameOm: body.nameOm.trim() } : {}),
        ...(typeof body.price === "number" ? { price: body.price } : {}),
        ...(typeof body.image === "string" ? { image: body.image.trim() } : {}),
        ...(typeof body.category === "string" ? { category: body.category } : {}),
        ...(typeof body.description === "string" ? { description: body.description.trim() } : {}),
        ...(typeof body.descriptionAm === "string" ? { descriptionAm: body.descriptionAm.trim() } : {}),
        ...(typeof body.descriptionOm === "string" ? { descriptionOm: body.descriptionOm.trim() } : {}),
      },
      include: { _count: { select: { likes: true } } },
    });
    return Response.json(menuDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "menu", "delete");
    const { id } = await ctx.params;
    const item = await prisma.menuItem.findUnique({ where: { id } });
    if (!item) return jsonError("Item not found", 404);
    await requireHotelScope(session, item.hotelId);
    await prisma.menuItem.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
