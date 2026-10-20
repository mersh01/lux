import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { promoDto } from "@/lib/serializers";

function parseWhen(value?: string) {
  if (!value?.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const hotelSelect = { name: true, nameAm: true, nameOm: true, image: true };
const menuSelect = { id: true, name: true, image: true, hotelId: true };
const promoInclude = {
  hotel: { select: hotelSelect },
  menuItem: { select: menuSelect },
} as const;

async function resolveMenuItemId(hotelId: string, menuItemId?: string | null) {
  const id = menuItemId?.trim() || "";
  if (!id) return null;
  const item = await prisma.menuItem.findFirst({
    where: { id, hotelId },
    select: { id: true },
  });
  return item?.id ?? null;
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
      menuItemId?: string | null;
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
    const hotelId =
      typeof body.hotelId === "string" && body.hotelId.trim() ? body.hotelId.trim() : promo.hotelId;
    const menuItemId =
      body.menuItemId !== undefined
        ? await resolveMenuItemId(hotelId, body.menuItemId)
        : undefined;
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
        ...(hotelId !== promo.hotelId ? { hotelId } : {}),
        ...(menuItemId !== undefined ? { menuItemId } : {}),
        ...(startsAt ? { startsAt } : {}),
        ...(endsAt ? { endsAt } : {}),
      },
      include: promoInclude,
    });
    return Response.json(promoDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}
