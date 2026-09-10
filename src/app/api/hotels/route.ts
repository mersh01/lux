import { catchRoute, jsonError, readSession, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelDto, hotelInclude } from "@/lib/serializers";
import { notifyUsers } from "@/lib/notify";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { sortHotels } from "@/lib/commerce";

export async function GET(request: Request) {
  try {
    const session = await readSession().catch(() => null);
    const { searchParams } = new URL(request.url);
    const sort = searchParams.get("sort") || "famous";
    const dir = searchParams.get("dir") || "desc";
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    const viewer = await viewerPlace(session?.id ?? null);
    const hotels = await prisma.hotel.findMany({
      include: hotelInclude,
      orderBy: { createdAt: "desc" },
    });
    const visible = hotels.filter((hotel) => visibleInCity(viewer, hotel));
    const dtos = await Promise.all(visible.map((hotel) => hotelDto(hotel, session?.id)));
    return Response.json(sortHotels(dtos, sort, dir, Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : viewer));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireSession(["admin"]);
    const body = (await request.json()) as {
      name?: string;
      description?: string;
      image?: string;
      address?: string;
      lat?: number;
      lng?: number;
      packaging?: string;
      kind?: string;
      comingSoon?: boolean;
      ownerId?: string;
    };
    if (!body.name?.trim() || !body.ownerId) {
      return jsonError("Hotel name and owner are required", 400);
    }
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !lat || !lng) {
      return jsonError("map.locationRequired", 400);
    }
    const owner = await prisma.user.findUnique({ where: { id: body.ownerId } });
    if (!owner || (owner.role !== "hotel_owner" && owner.role !== "admin")) {
      return jsonError("Owner must be an existing hotel owner account", 400);
    }
    const hotel = await prisma.hotel.create({
      data: {
        name: body.name.trim(),
        nameAm: (body as { nameAm?: string }).nameAm?.trim() || "",
        nameOm: (body as { nameOm?: string }).nameOm?.trim() || "",
        description: body.description?.trim() || "",
        descriptionAm: (body as { descriptionAm?: string }).descriptionAm?.trim() || "",
        descriptionOm: (body as { descriptionOm?: string }).descriptionOm?.trim() || "",
        image: body.image?.trim() || "",
        address: body.address?.trim() || "",
        lat,
        lng,
        packaging: body.packaging?.trim() || "Not specified",
        kind: body.kind || "both",
        comingSoon: Boolean(body.comingSoon),
        ownerId: owner.id,
      },
      include: hotelInclude,
    });
    if (!owner.hotelId) {
      await prisma.user.update({ where: { id: owner.id }, data: { hotelId: hotel.id } });
    }
    await notifyUsers([owner.id], {
      key: "notify.hotelCreated",
      params: { name: hotel.name },
      href: "/hotel",
      kind: "hotel",
    });
    return Response.json(await hotelDto(hotel));
  } catch (error) {
    return catchRoute(error);
  }
}
