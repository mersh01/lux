import { catchRoute, jsonError, readSession, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { venueVisibleToCustomer } from "@/lib/features";
import {
  hotelAcceptsCustomerBrowse,
  normalizeChannelsBody,
  stringifyOrderChannels,
} from "@/lib/orderChannels";
import { hotelDto, hotelInclude } from "@/lib/serializers";
import { notifyUsers } from "@/lib/notify";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { sortHotels } from "@/lib/commerce";
import { getSettings } from "@/lib/settings";

export async function GET(request: Request) {
  try {
    const session = await readSession().catch(() => null);
    const { searchParams } = new URL(request.url);
    const sort = searchParams.get("sort") || "famous";
    const dir = searchParams.get("dir") || "desc";
    const live = coordsFromUrl(request.url);
    const viewer = livePlace(await viewerPlace(session?.id ?? null), live);
    const hotels = await prisma.hotel.findMany({
      include: hotelInclude,
      orderBy: { createdAt: "desc" },
    });
    const platform = await getSettings();
    const customerView = !session || session.role === "customer";
    const visible = hotels.filter((hotel) => {
      if (!visibleInCity(viewer, hotel)) return false;
      if (customerView && !venueVisibleToCustomer(hotel, platform)) return false;
      // QR-only venues stay off the customer browse list.
      if (customerView && !hotelAcceptsCustomerBrowse(hotel)) return false;
      return true;
    });
    const dtos = await Promise.all(visible.map((hotel) => hotelDto(hotel, session?.id)));
    return Response.json(sortHotels(dtos, sort, dir, live ?? viewer));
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
      orderChannels?: string[];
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
    const channels = normalizeChannelsBody(body.orderChannels);
    if (channels && channels.length === 0) {
      return jsonError("channel.needOne", 400);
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
        ...(channels ? { orderChannels: stringifyOrderChannels(channels) } : {}),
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
