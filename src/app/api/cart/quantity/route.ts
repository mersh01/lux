import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { MAX_CART_QTY } from "@/lib/commerce";

export async function PATCH(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as { menuItemId?: string; quantity?: number };
    if (!body.menuItemId || body.quantity == null) return jsonError("menuItemId and quantity are required", 400);
    if (body.quantity <= 0) {
      await prisma.cartItem.deleteMany({ where: { userId: session.id, menuItemId: body.menuItemId } });
    } else {
      await prisma.cartItem.update({
        where: { userId_menuItemId: { userId: session.id, menuItemId: body.menuItemId } },
        data: { quantity: Math.min(MAX_CART_QTY, Math.floor(body.quantity)) },
      });
    }
    return Response.json(await mePayload(session.id));
  } catch (error) {
    return catchRoute(error);
  }
}
