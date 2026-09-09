import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, roomDto } from "@/lib/serializers";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { listHotelId, requireHotelScope } from "@/lib/access";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const hotelIdParam = new URL(request.url).searchParams.get("hotelId");
    if (session.role === "customer") {
      if (!hotelIdParam) return Response.json([]);
      const hotel = await prisma.hotel.findUnique({
        where: { id: hotelIdParam },
        select: { lat: true, lng: true, address: true },
      });
      const viewer = await viewerPlace(session.id);
      if (!hotel || !visibleInCity(viewer, hotel)) return Response.json([]);
      const rooms = await prisma.room.findMany({ where: { hotelId: hotelIdParam }, orderBy: { number: "asc" } });
      return Response.json(rooms.map(roomDto));
    }
    const hotelId = await listHotelId(session, hotelIdParam);
    if (hotelId === null) return Response.json([]);
    const rooms = await prisma.room.findMany({
      where: hotelId ? { hotelId } : {},
      orderBy: { number: "asc" },
    });
    return Response.json(rooms.map(roomDto));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "rooms", "create");
    const hotelId = actor.assignedHotelId ?? (await hotelIdFor(session.id, session.hotelId)) ?? undefined;
    const body = (await request.json()) as {
      number?: string;
      type?: string;
      price?: number;
      capacity?: number;
      hotelId?: string;
    };
    const target = session.role === "admin" && body.hotelId ? body.hotelId : hotelId;
    if (!target || !body.number?.trim() || body.price == null) {
      return jsonError("Room number, price, and hotel are required", 400);
    }
    if (session.role !== "admin") await requireHotelScope(session, target);
    const room = await prisma.room.create({
      data: {
        hotelId: target,
        number: body.number.trim(),
        type: body.type?.trim() || "Standard",
        price: Number(body.price),
        capacity: Number(body.capacity ?? 2),
      },
    });
    return Response.json(roomDto(room));
  } catch (error) {
    return catchRoute(error);
  }
}
