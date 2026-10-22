import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, promoDto } from "@/lib/serializers";
import { appOrigin, initializeChapa, verifyChapaWithRetry } from "@/lib/payment";
import { getSettings } from "@/lib/settings";

type Ctx = { params: Promise<{ id: string }> };

/** GET — verify Chapa payment for a pending promotion (return-URL flow). */
export async function GET(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["admin", "hotel_owner"]);
    const { id } = await ctx.params;
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) return jsonError("Promotion not found", 404);

    if (session.role === "hotel_owner") {
      const hotelId = await hotelIdFor(session.id, session.hotelId);
      if (promo.hotelId !== hotelId) return jsonError("Not allowed", 403);
    }

    if (promo.paymentStatus === "paid" && promo.active) {
      return Response.json(promoDto(promo));
    }

    const txRef = promo.paymentRef || `promo-${promo.id}`;
    const verified = await verifyChapaWithRetry(txRef);
    if (verified.ok) {
      const updated = await prisma.promotion.update({
        where: { id },
        data: { paymentStatus: "paid", active: true, paymentRef: txRef },
        include: {
          hotel: { select: { name: true, nameAm: true, nameOm: true, image: true } },
          menuItem: { select: { id: true, name: true, image: true, hotelId: true } },
        },
      });
      return Response.json(promoDto(updated));
    }
    if (verified.failed) {
      const updated = await prisma.promotion.update({
        where: { id },
        data: { paymentStatus: "failed", paymentRef: txRef },
        include: {
          hotel: { select: { name: true, nameAm: true, nameOm: true, image: true } },
          menuItem: { select: { id: true, name: true, image: true, hotelId: true } },
        },
      });
      return Response.json(promoDto(updated));
    }
    return Response.json(promoDto(promo));
  } catch (error) {
    return catchRoute(error);
  }
}

/** POST — retry / re-initiate Chapa checkout for a pending or failed promotion. */
export async function POST(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "admin"]);
    const { id } = await ctx.params;
    const promo = await prisma.promotion.findUnique({ where: { id } });
    if (!promo) return jsonError("Promotion not found", 404);

    if (session.role === "hotel_owner") {
      const hotelId = await hotelIdFor(session.id, session.hotelId);
      if (promo.hotelId !== hotelId) return jsonError("Not allowed", 403);
    }

    if (promo.paymentStatus === "paid") {
      return jsonError("promo.alreadyPaid", 400);
    }
    if (promo.paymentStatus === "free") {
      return jsonError("promo.noPaymentNeeded", 400);
    }

    const settings = await getSettings();
    const days = Math.max(
      1,
      Math.ceil((promo.endsAt.getTime() - promo.startsAt.getTime()) / (1000 * 60 * 60 * 24)),
    );
    const amount =
      promo.paidAmount > 0 ? promo.paidAmount : days * settings.promoPricePerDay;

    const owner = await prisma.user.findUnique({
      where: { id: session.id },
      select: { email: true, name: true, phone: true },
    });

    const txRef = `promo-${promo.id}-${Date.now().toString(36)}`;
    await prisma.promotion.update({
      where: { id },
      data: { paymentRef: txRef, paymentStatus: "pending", paidAmount: amount },
    });

    const origin = appOrigin(request);
    const checkoutUrl = await initializeChapa({
      amount,
      email: owner?.email || "owner@lux.app",
      firstName: owner?.name?.split(" ")[0] || "Owner",
      phone: owner?.phone || undefined,
      txRef,
      returnUrl: `${origin}/hotel/promotions?paid=${promo.id}`,
      callbackUrl: `${origin}/api/payments/webhook`,
    });

    return Response.json({ checkoutUrl, cost: amount, days, id: promo.id });
  } catch (error) {
    return catchRoute(error);
  }
}
