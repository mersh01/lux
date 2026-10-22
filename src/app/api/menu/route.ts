import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { venueOffersFood } from "@/lib/features";
import { orderedMenuItemIds } from "@/lib/menuLikeAccess";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, menuDto } from "@/lib/serializers";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const session = await requireSession().catch(() => null);
    let hotelId = searchParams.get("hotelId");
    if (
      !hotelId &&
      session &&
      (session.role === "hotel_owner" || session.role === "hotel_staff")
    ) {
      hotelId = await hotelIdFor(session.id, session.hotelId);
    }
    const popular = searchParams.get("popular") === "1";
    const likedOnly = searchParams.get("liked") === "1";
    const tableToken = searchParams.get("table") || "";

    // If a valid table token is provided for this hotel, skip city filtering
    let seatedAtHotel: string | null = null;
    if (tableToken && hotelId) {
      const seated = await prisma.diningTable.findFirst({
        where: { token: tableToken, hotelId, active: true },
        select: { id: true },
      });
      if (seated) seatedAtHotel = hotelId;
    }

    // Favorites: return the signed-in user's liked dishes directly (skip city gate).
    if (likedOnly) {
      if (!session) return jsonError("Sign in required", 401);
      const likes = await prisma.menuLike.findMany({
        where: { userId: session.id },
        orderBy: { createdAt: "desc" },
        include: {
          item: {
            include: {
              hotel: {
                select: {
                  name: true,
                  nameAm: true,
                  nameOm: true,
                  lat: true,
                  lng: true,
                  address: true,
                  comingSoon: true,
                  kind: true,
                },
              },
              _count: { select: { likes: true } },
            },
          },
        },
      });
      const items = likes.map((row) => row.item).filter(Boolean);
      return Response.json(items.map((item) => menuDto(item, true, true)));
    }

    const items = await prisma.menuItem.findMany({
      where: hotelId ? { hotelId } : {},
      include: {
        hotel: {
          select: {
            name: true,
            nameAm: true,
            nameOm: true,
            lat: true,
            lng: true,
            address: true,
            comingSoon: true,
            kind: true,
          },
        },
        _count: { select: { likes: true } },
      },
      orderBy: popular ? { likes: { _count: "desc" } } : { createdAt: "desc" },
      ...(popular ? { take: 8 } : {}),
    });
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    const platform = await getSettings();
    const customerView = !session || session.role === "customer";
    const visible = items.filter((item) => {
      // Seated QR guests skip city GPS for this hotel's menu only.
      const seatedHere = Boolean(seatedAtHotel && item.hotelId === seatedAtHotel);
      if (!seatedHere && !visibleInCity(viewer, item.hotel)) return false;
      if (
        item.hotel.comingSoon &&
        !seatedHere &&
        session?.role !== "hotel_owner" &&
        session?.role !== "hotel_staff" &&
        session?.role !== "admin"
      ) {
        return false;
      }
      if (
        customerView &&
        !seatedHere &&
        (platform.enableRestaurants === false || !venueOffersFood(item.hotel))
      ) {
        return false;
      }
      return true;
    });
    const ids = visible.map((item) => item.id);
    const likedIds = session
      ? new Set(
          (
            await prisma.menuLike.findMany({
              where: { userId: session.id, menuItemId: { in: ids } },
              select: { menuItemId: true },
            })
          ).map((row) => row.menuItemId),
        )
      : new Set<string>();
    const orderedIds = session ? await orderedMenuItemIds(session.id, ids) : new Set<string>();
    return Response.json(visible.map((item) => menuDto(item, likedIds.has(item.id), orderedIds.has(item.id))));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "menu", "create");
    const hotelId = actor.assignedHotelId ?? (await hotelIdFor(session.id, session.hotelId));
    if (!hotelId) return jsonError("No hotel is assigned to this account", 400);
    const body = (await request.json()) as {
      name?: string;
      nameAm?: string;
      nameOm?: string;
      price?: number;
      image?: string;
      category?: string;
      description?: string;
      descriptionAm?: string;
      descriptionOm?: string;
      hotelId?: string;
    };
    if (!body.name?.trim() || body.price == null || Number(body.price) < 0) {
      return jsonError("Name and a valid price are required", 400);
    }
    const targetHotel = session.role === "admin" && body.hotelId ? body.hotelId : hotelId;
    const item = await prisma.menuItem.create({
      data: {
        hotelId: targetHotel,
        name: body.name.trim(),
        nameAm: body.nameAm?.trim() || "",
        nameOm: body.nameOm?.trim() || "",
        price: Number(body.price),
        image: body.image?.trim() || "",
        category: body.category || "Regular",
        description: body.description?.trim() || "",
        descriptionAm: body.descriptionAm?.trim() || "",
        descriptionOm: body.descriptionOm?.trim() || "",
      },
      include: { _count: { select: { likes: true } } },
    });
    return Response.json(menuDto(item));
  } catch (error) {
    return catchRoute(error);
  }
}
