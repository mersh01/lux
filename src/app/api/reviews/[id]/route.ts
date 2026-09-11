import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { hotelDto, hotelInclude } from "@/lib/serializers";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["customer", "admin"]);
    const { id } = await ctx.params;
    const row = await prisma.review.findUnique({ where: { id } });
    if (!row) return jsonError("Not found", 404);
    const own = session.role === "customer" && session.id === row.userId;
    if (!own && session.role !== "admin") return jsonError("Not allowed", 403);
    const hotelId = row.hotelId;
    await prisma.review.delete({ where: { id } });
    const hotel = await prisma.hotel.findUnique({ where: { id: hotelId }, include: hotelInclude });
    return Response.json(hotel ? await hotelDto(hotel, session.id) : { ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["customer"]);
    const { id } = await ctx.params;
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action !== "report") return jsonError("Unknown action", 400);
    const row = await prisma.review.findUnique({ where: { id }, include: { hotel: { select: { name: true } } } });
    if (!row) return jsonError("Not found", 404);
    if (row.userId === session.id) return jsonError("Not allowed", 400);
    const reporter = await prisma.user.findUnique({ where: { id: session.id }, select: { name: true } });
    const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { id: true } });
    await notifyUsers(
      admins.map((admin) => admin.id),
      {
        key: "notify.reviewReport",
        params: { name: reporter?.name ?? "Customer", hotel: row.hotel.name },
        href: `/customer/restaurants/${row.hotelId}?tab=reviews`,
        kind: "review",
      },
    );
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
