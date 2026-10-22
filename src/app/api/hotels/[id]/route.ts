import { catchRoute, jsonError, readSession, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelAcceptsChannel, normalizeChannelsBody, stringifyOrderChannels } from "@/lib/orderChannels";
import { hotelDto, hotelIdFor, hotelInclude } from "@/lib/serializers";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const session = await readSession().catch(() => null);
    const hotel = await prisma.hotel.findUnique({ where: { id }, include: hotelInclude });
    if (!hotel) return jsonError("Hotel not found", 404);
    const tableToken = new URL(request.url).searchParams.get("table");
    const seated = tableToken
      ? await prisma.diningTable.findFirst({ where: { token: tableToken, hotelId: id, active: true } })
      : null;
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    if (!seated && !visibleInCity(viewer, hotel)) return jsonError("city.blocked", 404);
    // QR-only venues: allow table session; otherwise require a browse channel.
    if (
      !seated &&
      (!session || session.role === "customer") &&
      !hotelAcceptsChannel(hotel, "web") &&
      !hotelAcceptsChannel(hotel, "app")
    ) {
      return jsonError("channel.webOff", 403);
    }
    return Response.json(await hotelDto(hotel, session?.id));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["admin", "hotel_owner", "hotel_staff"]);
    const { id } = await ctx.params;
    const hotel = await prisma.hotel.findUnique({ where: { id } });
    if (!hotel) return jsonError("Hotel not found", 404);
    if (session.role === "hotel_staff") {
      const actor = await hotelActor(["hotel_staff"]);
      assertPerm(actor, "dashboard", "update");
      if (actor.assignedHotelId !== id) {
        return jsonError("You can only edit your own hotel", 403);
      }
    } else if (session.role !== "admin" && hotel.ownerId !== session.id) {
      // The dashboard resolves an owner's hotel via the account's assigned
      // hotelId (hotelIdFor) — a hotel can be assigned to an owner account
      // whose id is not Hotel.ownerId. Allow the edit when this is the
      // hotel assigned to their account, not just when they are ownerId.
      const ownerUser = await prisma.user.findUnique({
        where: { id: session.id },
        select: { hotelId: true },
      });
      const assignedHotelId =
        ownerUser?.hotelId ?? (await hotelIdFor(session.id, session.hotelId));
      if (assignedHotelId !== id) {
        return jsonError("You can only edit your own hotel", 403);
      }
    }
    const body = (await request.json()) as Record<string, unknown>;
    const updated = await prisma.hotel.update({
      where: { id },
      data: {
        ...(typeof body.name === "string" ? { name: body.name.trim() } : {}),
        ...(typeof body.nameAm === "string" ? { nameAm: body.nameAm.trim() } : {}),
        ...(typeof body.nameOm === "string" ? { nameOm: body.nameOm.trim() } : {}),
        ...(typeof body.description === "string" ? { description: body.description.trim() } : {}),
        ...(typeof body.descriptionAm === "string" ? { descriptionAm: body.descriptionAm.trim() } : {}),
        ...(typeof body.descriptionOm === "string" ? { descriptionOm: body.descriptionOm.trim() } : {}),
        ...(typeof body.image === "string" ? { image: body.image.trim() } : {}),
        ...(typeof body.address === "string" ? { address: body.address.trim() } : {}),
        ...(typeof body.lat === "number" ? { lat: body.lat } : {}),
        ...(typeof body.lng === "number" ? { lng: body.lng } : {}),
        ...(typeof body.packaging === "string" ? { packaging: body.packaging.trim() } : {}),
        ...(typeof body.kind === "string" ? { kind: body.kind } : {}),
        ...(typeof body.comingSoon === "boolean" ? { comingSoon: body.comingSoon } : {}),
        ...(body.deliveryMode === "platform" || body.deliveryMode === "inhouse" || body.deliveryMode === "both"
          ? { deliveryMode: body.deliveryMode }
          : {}),
        ...(typeof body.acceptsDelivery === "boolean" ? { acceptsDelivery: body.acceptsDelivery } : {}),
        ...(typeof body.acceptsPickup === "boolean" ? { acceptsPickup: body.acceptsPickup } : {}),
        ...(typeof body.acceptsDineIn === "boolean" ? { acceptsDineIn: body.acceptsDineIn } : {}),
        ...(normalizeChannelsBody(body.orderChannels)
          ? { orderChannels: stringifyOrderChannels(normalizeChannelsBody(body.orderChannels)!) }
          : {}),
      },
      include: hotelInclude,
    });
    return Response.json(await hotelDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_: Request, ctx: Ctx) {
  try {
    await requireSession(["admin"]);
    const { id } = await ctx.params;
    await prisma.hotel.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
