import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { promoDto } from "@/lib/serializers";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";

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
    const session = await requireSession().catch(() => null);
    const { searchParams } = new URL(request.url);
    const hotelIdParam = searchParams.get("hotelId");
    const all = searchParams.get("all") === "1";

    if (all) {
      await requireSession(["admin"]);
      const rows = await prisma.promotion.findMany({
        where: hotelIdParam ? { hotelId: hotelIdParam } : {},
        include: promoInclude,
        orderBy: { startsAt: "desc" },
      });
      return Response.json(rows.map(promoDto));
    }

    const now = new Date();
    const rows = await prisma.promotion.findMany({
      where: {
        active: true,
        ...(hotelIdParam ? { hotelId: hotelIdParam } : {}),
      },
      include: promoInclude,
      orderBy: { startsAt: "desc" },
    });
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    return Response.json(
      rows
        .filter((row) => {
          if (row.startsAt > now || row.endsAt < now) return false;
          // Restaurant-scoped fetch (QR / venue page): show that hotel's promos without city gate.
          if (hotelIdParam) return true;
          return visibleInCity(viewer, row.hotel);
        })
        // Dish-linked promos first so menu offers are not buried behind restaurant-wide ones.
        .sort((a, b) => Number(Boolean(b.menuItemId)) - Number(Boolean(a.menuItemId)))
        .map(promoDto),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireSession(["admin"]);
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
    };
    const startsAt = parseWhen(body.startsAt);
    const endsAt = parseWhen(body.endsAt);
    if (!body.hotelId || !body.title?.trim() || !startsAt || !endsAt) {
      return jsonError("promo.required", 400);
    }
    if (endsAt <= startsAt) return jsonError("promo.invalidDates", 400);
    const menuItemId = await resolveMenuItemId(body.hotelId, body.menuItemId);
    const created = await prisma.promotion.create({
      data: {
        hotelId: body.hotelId,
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
      },
      include: promoInclude,
    });
    return Response.json(promoDto(created));
  } catch (error) {
    return catchRoute(error);
  }
}
