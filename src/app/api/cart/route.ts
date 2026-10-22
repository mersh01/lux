import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cartDto } from "@/lib/serializers";
import { mePayload } from "@/lib/me";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { MAX_CART_QTY } from "@/lib/commerce";

export async function GET() {
  try {
    const session = await requireSession(["customer"]);
    const rows = await prisma.cartItem.findMany({
      where: { userId: session.id },
      include: {
        item: {
          include: {
            hotel: {
              select: {
                name: true,
                nameAm: true,
                nameOm: true,
                acceptsDelivery: true,
                acceptsPickup: true,
                acceptsDineIn: true,
                deliveryMode: true,
              },
            },
            _count: { select: { likes: true } },
          },
        },
      },
    });
    return Response.json(rows.map(cartDto));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as { menuItemId?: string; quantity?: number; tableToken?: string };
    if (!body.menuItemId) return jsonError("menuItemId is required", 400);
    const item = await prisma.menuItem.findUnique({
      where: { id: body.menuItemId },
      include: { hotel: { select: { lat: true, lng: true, address: true, comingSoon: true } } },
    });
    if (!item) return jsonError("Item not found", 404);
    if (item.hotel.comingSoon) return jsonError("comingSoon", 400);
    // Seated QR guest: a valid table token for this hotel bypasses the city gate,
    // same as /api/menu?table= (GPS/profile pin may be stale or from another city).
    const tableToken = body.tableToken?.trim() || "";
    const seated = tableToken
      ? await prisma.diningTable.findFirst({
          where: { token: tableToken, hotelId: item.hotelId, active: true },
          select: { id: true },
        })
      : null;
    if (!seated) {
      const viewer = await viewerPlace(session.id);
      if (!visibleInCity(viewer, item.hotel)) return jsonError("city.blocked", 400);
    }
    const quantity = Math.min(MAX_CART_QTY, Math.max(1, Number(body.quantity ?? 1)));
    const existing = await prisma.cartItem.findUnique({
      where: { userId_menuItemId: { userId: session.id, menuItemId: item.id } },
    });
    const next = Math.min(MAX_CART_QTY, (existing?.quantity ?? 0) + quantity);
    await prisma.cartItem.upsert({
      where: { userId_menuItemId: { userId: session.id, menuItemId: item.id } },
      create: { userId: session.id, menuItemId: item.id, quantity },
      update: { quantity: next },
    });
    return Response.json(await mePayload(session.id));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE() {
  try {
    const session = await requireSession(["customer"]);
    await prisma.cartItem.deleteMany({ where: { userId: session.id } });
    return Response.json(await mePayload(session.id));
  } catch (error) {
    return catchRoute(error);
  }
}
