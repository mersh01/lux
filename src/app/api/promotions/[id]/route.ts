import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, promoDto } from "@/lib/serializers";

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
    const session = await requireSession(["admin", "hotel_owner"]);
    const { id } = await context.params;
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) return jsonError("Promotion not found", 404);

    // Hotel owner can only delete their own unpaid promos
    if (session.role === "hotel_owner") {
      const hotelId = await hotelIdFor(session.id, session.hotelId);
      if (promo.hotelId !== hotelId) return jsonError("Not allowed", 403);
      if (promo.paymentStatus === "paid") return jsonError("Cannot delete paid promotions", 400);
    }

    await prisma.promotion.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession(["admin", "hotel_owner"]);
    const { id } = await context.params;
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) return jsonError("Promotion not found", 404);

    // Hotel owner: can only update their own pending promos (limited fields)
    if (session.role === "hotel_owner") {
      const hotelId = await hotelIdFor(session.id, session.hotelId);
      if (promo.hotelId !== hotelId) return jsonError("Not allowed", 403);
      if (promo.paymentStatus === "paid" && promo.active) {
        return jsonError("Cannot edit active paid promotions", 400);
      }
    }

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
      type?: string;
      eventLink?: string;
      linkLabel?: string;
      /** Admin only: approve unpaid owner promo without Chapa, or mark failed. */
      paymentStatus?: string;
      approve?: boolean;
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
      body.menuItemId !== undefined && hotelId
        ? await resolveMenuItemId(hotelId, body.menuItemId)
        : undefined;
    // Admin approve: waive payment and activate
    let paymentPatch: { paymentStatus?: string; active?: boolean } = {};
    if (session.role === "admin") {
      if (body.approve === true) {
        paymentPatch = { paymentStatus: "free", active: true };
      } else if (
        typeof body.paymentStatus === "string" &&
        ["free", "pending", "paid", "failed"].includes(body.paymentStatus)
      ) {
        paymentPatch = { paymentStatus: body.paymentStatus };
      }
    }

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
        ...(typeof body.type === "string" ? { type: body.type } : {}),
        ...(typeof body.eventLink === "string" ? { eventLink: body.eventLink.trim() } : {}),
        ...(typeof body.linkLabel === "string" ? { linkLabel: body.linkLabel.trim() } : {}),
        ...paymentPatch,
      },
      include: promoInclude,
    });
    return Response.json(promoDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}
