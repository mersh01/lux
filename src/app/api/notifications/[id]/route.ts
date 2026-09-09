import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(_: Request, ctx: Ctx) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    const row = await prisma.notification.findUnique({ where: { id } });
    if (!row || row.userId !== session.id) return jsonError("Notification not found", 404);
    await prisma.notification.update({ where: { id }, data: { read: true } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
