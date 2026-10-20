import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { hasOrderedMenuItem } from "@/lib/menuLikeAccess";
import { prisma } from "@/lib/prisma";
import { menuDto } from "@/lib/serializers";
import { notifyUsers } from "@/lib/notify";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["customer"]);
    const { id } = await ctx.params;
    const item = await prisma.menuItem.findUnique({ where: { id } });
    if (!item) return jsonError("Item not found", 404);
    const existing = await prisma.menuLike.findUnique({
      where: { userId_menuItemId: { userId: session.id, menuItemId: id } },
    });
    const ordered = await hasOrderedMenuItem(session.id, id);
    if (existing) {
      await prisma.menuLike.delete({ where: { userId_menuItemId: { userId: session.id, menuItemId: id } } });
    } else {
      if (!ordered) return jsonError("item.needOrderToLike", 400);
      await prisma.menuLike.create({ data: { userId: session.id, menuItemId: id } });
      const owner = await prisma.hotel.findUnique({
        where: { id: item.hotelId },
        select: { ownerId: true, name: true },
      });
      await notifyUsers([owner?.ownerId], {
        key: "notify.like",
        params: { name: item.name, hotel: owner?.name ?? "" },
        href: "/hotel/menu",
        kind: "like",
      });
    }
    const updated = await prisma.menuItem.findUnique({
      where: { id },
      include: { _count: { select: { likes: true } } },
    });
    return Response.json(menuDto(updated!, !existing, ordered));
  } catch (error) {
    return catchRoute(error);
  }
}
