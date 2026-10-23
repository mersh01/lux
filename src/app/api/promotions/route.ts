import { catchRoute, jsonError, readSession, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, promoDto } from "@/lib/serializers";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { getSettings } from "@/lib/settings";
import { appOrigin, initializeChapa } from "@/lib/payment";

const hotelSelect = { name: true, nameAm: true, nameOm: true, image: true, lat: true, lng: true, address: true };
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

function parseWhen(value?: string) {
  if (!value?.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(request: Request) {
  try {
    const session = await readSession();
    const { searchParams } = new URL(request.url);
    const hotelIdParam = searchParams.get("hotelId");
    const all = searchParams.get("all") === "1";
    const mine = searchParams.get("mine") === "1";

    // Hotel owner: list their own promotions
    if (mine && session) {
      if (session.role !== "hotel_owner" && session.role !== "admin") {
        return jsonError("Not allowed", 403);
      }
      const hotelId = session.role === "admin" ? null : await hotelIdFor(session.id, session.hotelId);
      const rows = await prisma.promotion.findMany({
        where: hotelId ? { hotelId } : {},
        include: promoInclude,
        orderBy: { createdAt: "desc" },
      });
      return Response.json(rows.map(promoDto));
    }

    // Admin: list all promotions
    if (all) {
      await requireSession(["admin"]);
      const rows = await prisma.promotion.findMany({
        where: hotelIdParam ? { hotelId: hotelIdParam } : {},
        include: promoInclude,
        orderBy: { startsAt: "desc" },
      });
      return Response.json(rows.map(promoDto));
    }

    // Public: active promotions for customers
    const now = new Date();
    const typeParam = searchParams.get("type");
    const rows = await prisma.promotion.findMany({
      where: {
        active: true,
        paymentStatus: { in: ["free", "paid"] },
        ...(hotelIdParam ? { hotelId: hotelIdParam } : {}),
        ...(typeParam && ["restaurant", "event", "menu"].includes(typeParam)
          ? { type: typeParam }
          : {}),
      },
      include: promoInclude,
      orderBy: { startsAt: "desc" },
    });
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    return Response.json(
      rows
        .filter((row) => {
          if (row.startsAt > now || row.endsAt < now) return false;
          if (hotelIdParam) return true;
          // Platform-wide event promos (no hotel) are always visible
          if (!row.hotelId || !row.hotel) return row.type === "event";
          return visibleInCity(viewer, row.hotel);
        })
        .sort((a, b) => Number(Boolean(b.menuItemId)) - Number(Boolean(a.menuItemId)))
        .map(promoDto),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["admin", "hotel_owner"]);
    const body = (await request.json()) as {
      title?: string;
      titleAm?: string;
      titleOm?: string;
      body?: string;
      bodyAm?: string;
      bodyOm?: string;
      image?: string;
      hotelId?: string;
      menuItemId?: string | null;
      active?: boolean;
      startsAt?: string;
      endsAt?: string;
      type?: string;
      eventLink?: string;
      linkLabel?: string;
    };
    const startsAt = parseWhen(body.startsAt);
    const endsAt = parseWhen(body.endsAt);
    if (!body.title?.trim() || !startsAt || !endsAt) {
      return jsonError("promo.required", 400);
    }
    if (endsAt <= startsAt) return jsonError("promo.invalidDates", 400);

    const promoType = body.type || "restaurant";
    if (!(["restaurant", "event", "menu"] as string[]).includes(promoType)) {
      return jsonError("Invalid promotion type", 400);
    }

    // For restaurant/menu types, hotelId is required
    let hotelId: string | null = null;
    if (promoType === "restaurant" || promoType === "menu") {
      if (session.role === "hotel_owner") {
        hotelId = await hotelIdFor(session.id, session.hotelId);
        if (!hotelId) return jsonError("No hotel assigned", 400);
      } else {
        hotelId = body.hotelId?.trim() || null;
        if (!hotelId) return jsonError("promo.required", 400);
      }
    } else if (promoType === "event") {
      // Event promos: hotelId optional, eventLink required
      if (!body.eventLink?.trim()) return jsonError("Event link is required", 400);
      hotelId = body.hotelId?.trim() || null;
    }

    const menuItemId = hotelId ? await resolveMenuItemId(hotelId, body.menuItemId) : null;

    // Admin: create directly (free, active)
    if (session.role === "admin") {
      const created = await prisma.promotion.create({
        data: {
          hotelId,
          menuItemId,
          title: body.title.trim(),
          titleAm: body.titleAm?.trim() || "",
          titleOm: body.titleOm?.trim() || "",
          body: body.body?.trim() || "",
          bodyAm: body.bodyAm?.trim() || "",
          bodyOm: body.bodyOm?.trim() || "",
          image: body.image?.trim() || "",
          active: body.active !== false,
          startsAt,
          endsAt,
          type: promoType,
          eventLink: body.eventLink?.trim() || "",
          linkLabel: body.linkLabel?.trim() || "",
          creatorId: session.id,
          creatorRole: "admin",
          paymentStatus: "free",
        },
        include: promoInclude,
      });
      return Response.json(promoDto(created));
    }

    // Hotel owner: create with payment (restaurant / menu only)
    if (promoType === "event") {
      return jsonError("promo.ownerNoEvent", 400);
    }
    const settings = await getSettings();
    const days = Math.max(
      1,
      Math.ceil((endsAt.getTime() - startsAt.getTime()) / (1000 * 60 * 60 * 24)),
    );
    if (days < settings.promoMinDays) return jsonError(`Minimum ${settings.promoMinDays} day(s)`, 400);
    if (days > settings.promoMaxDays) return jsonError(`Maximum ${settings.promoMaxDays} days`, 400);
    const amount = days * settings.promoPricePerDay;

    const created = await prisma.promotion.create({
      data: {
        hotelId,
        menuItemId,
        title: body.title.trim(),
        titleAm: body.titleAm?.trim() || "",
        titleOm: body.titleOm?.trim() || "",
        body: body.body?.trim() || "",
        bodyAm: body.bodyAm?.trim() || "",
        bodyOm: body.bodyOm?.trim() || "",
        image: body.image?.trim() || "",
        active: false,
        startsAt,
        endsAt,
        type: promoType,
        eventLink: body.eventLink?.trim() || "",
        linkLabel: body.linkLabel?.trim() || "",
        creatorId: session.id,
        creatorRole: "hotel_owner",
        paymentStatus: "pending",
        paidAmount: amount,
      },
      include: promoInclude,
    });

    // Get owner info for Chapa
    const owner = await prisma.user.findUnique({
      where: { id: session.id },
      select: { email: true, name: true, phone: true },
    });

    const txRef = `promo-${created.id}`;
    await prisma.promotion.update({ where: { id: created.id }, data: { paymentRef: txRef } });

    const origin = appOrigin(request);
    // Return via /api/payments/return so Chapa can land without a session cookie;
    // that route verifies + marks paid, then redirects to /hotel/promotions?paid=
    const checkoutUrl = await initializeChapa({
      amount,
      email: owner?.email || "owner@lux.app",
      firstName: owner?.name?.split(" ")[0] || "Owner",
      phone: owner?.phone || undefined,
      txRef,
      returnUrl: `${origin}/api/payments/return`,
      callbackUrl: `${origin}/api/payments/webhook`,
    });

    return Response.json({ ...promoDto(created), checkoutUrl, cost: amount, days });
  } catch (error) {
    return catchRoute(error);
  }
}
