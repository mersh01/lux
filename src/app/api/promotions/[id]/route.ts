import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { promoDto } from "@/lib/serializers";

function parseWhen(value?: string) {
  if (!value?.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireSession(["admin"]);
    const { id } = await context.params;
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) return jsonError("Promotion not found", 404);
    await prisma.promotion.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireSession(["admin"]);
    const { id } = await context.params;
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) return jsonError("Promotion not found", 404);
    const body = (await request.json()) as {
      active?: boolean;
      title?: string;
      titleAm?: string;
      titleOm?: string;
      body?: string;
      bodyAm?: string;
      bodyOm?: string;
      image?: string;
      hotelId?: string;
      startsAt?: string;
      endsAt?: string;
    };
    const startsAt = body.startsAt !== undefined ? parseWhen(body.startsAt) : undefined;
    const endsAt = body.endsAt !== undefined ? parseWhen(body.endsAt) : undefined;
    if (body.startsAt !== undefined && !startsAt) return jsonError("promo.required", 400);
    if (body.endsAt !== undefined && !endsAt) return jsonError("promo.required", 400);
    const nextStart = startsAt ?? promo.startsAt;
    const nextEnd = endsAt ?? promo.endsAt;
    if (nextEnd <= nextStart) return jsonError("promo.invalidDates", 400);
    const updated = await prisma.promotion.update({
      where: { id },
      data: {
        ...(typeof body.active === "boolean" ? { active: body.active } : {}),
        ...(typeof body.title === "string" ? { title: body.title.trim() } : {}),
        ...(typeof body.titleAm === "string" ? { titleAm: body.titleAm.trim() } : {}),
        ...(typeof body.titleOm === "string" ? { titleOm: body.titleOm.trim() } : {}),
        ...(typeof body.body === "string" ? { body: body.body.trim() } : {}),
        ...(typeof body.bodyAm === "string" ? { bodyAm: body.bodyAm.trim() } : {}),
        ...(typeof body.bodyOm === "string" ? { bodyOm: body.bodyOm.trim() } : {}),
        ...(typeof body.image === "string" ? { image: body.image.trim() } : {}),
        ...(typeof body.hotelId === "string" && body.hotelId ? { hotelId: body.hotelId } : {}),
        ...(startsAt ? { startsAt } : {}),
        ...(endsAt ? { endsAt } : {}),
      },
      include: { hotel: { select: { name: true, nameAm: true, nameOm: true, image: true } } },
    });
    return Response.json(promoDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}
