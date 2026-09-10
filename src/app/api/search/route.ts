import { catchRoute, readSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelDto, hotelInclude, menuDto } from "@/lib/serializers";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { rankHits } from "@/lib/search";

export async function GET(request: Request) {
  try {
    const session = await readSession().catch(() => null);
    const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
    if (!q) return Response.json({ dishes: [], hotels: [] });
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    const staff = session?.role === "hotel_owner" || session?.role === "hotel_staff" || session?.role === "admin";
    const [menuRows, hotelRows] = await Promise.all([
      prisma.menuItem.findMany({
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
            },
          },
          _count: { select: { likes: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.hotel.findMany({ include: hotelInclude }),
    ]);
    const hotelsVisible = hotelRows.filter(
      (hotel) => visibleInCity(viewer, hotel) && (staff || !hotel.comingSoon),
    );
    const dishesVisible = menuRows.filter(
      (item) => visibleInCity(viewer, item.hotel) && (staff || !item.hotel.comingSoon),
    );
    const likedIds = session
      ? new Set(
          (
            await prisma.menuLike.findMany({
              where: { userId: session.id, menuItemId: { in: dishesVisible.map((item) => item.id) } },
              select: { menuItemId: true },
            })
          ).map((row) => row.menuItemId),
        )
      : new Set<string>();

    const dishes = rankHits(q, dishesVisible, (item) => [
      { text: item.name, weight: 1.2, role: "name" },
      { text: item.nameAm, weight: 1.2, role: "name" },
      { text: item.nameOm, weight: 1.2, role: "name" },
      { text: item.category, weight: 0.55, role: "meta" },
      { text: item.hotel.name, weight: 0.7, role: "name" },
      { text: item.hotel.nameAm, weight: 0.7, role: "name" },
      { text: item.hotel.nameOm, weight: 0.7, role: "name" },
      { text: item.description, weight: 0.35, role: "meta" },
      { text: item.descriptionAm, weight: 0.35, role: "meta" },
      { text: item.descriptionOm, weight: 0.35, role: "meta" },
    ]);
    const nameMatched = rankHits(q, hotelsVisible, (hotel) => [
      { text: hotel.name, weight: 1.2, role: "name" },
      { text: hotel.nameAm, weight: 1.2, role: "name" },
      { text: hotel.nameOm, weight: 1.2, role: "name" },
      { text: hotel.address, weight: 0.4, role: "meta" },
      { text: hotel.description, weight: 0.35, role: "meta" },
      { text: hotel.descriptionAm, weight: 0.35, role: "meta" },
      { text: hotel.descriptionOm, weight: 0.35, role: "meta" },
    ]);
    const dishHotelIds = new Set(dishes.map((item) => item.hotelId));
    const related = hotelsVisible.filter((hotel) => dishHotelIds.has(hotel.id) || nameMatched.some((row) => row.id === hotel.id));
    related.sort((a, b) => {
      const aHit = nameMatched.findIndex((row) => row.id === a.id);
      const bHit = nameMatched.findIndex((row) => row.id === b.id);
      const aRank = aHit === -1 ? 1000 : aHit;
      const bRank = bHit === -1 ? 1000 : bHit;
      return aRank - bRank;
    });
    return Response.json({
      dishes: dishes.slice(0, 20).map((item) => menuDto(item, likedIds.has(item.id))),
      hotels: await Promise.all(related.slice(0, 12).map((hotel) => hotelDto(hotel, session?.id))),
    });
  } catch (error) {
    return catchRoute(error);
  }
}
