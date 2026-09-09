import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, roomDto } from "@/lib/serializers";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { listHotelId, requireHotelScope } from "@/lib/access";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { readRoomImages, writeRoomImage } from "@/lib/roomImage";
import { todayStamp } from "@/lib/roomAvailability";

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
      const rooms = await prisma.room.findMany({
        where: { hotelId: hotelIdParam },
        include: {
          bookings: {
            where: { status: { in: ["confirmed", "checked-in"] }, checkOut: { gte: todayStamp() } },
            select: { checkIn: true, checkOut: true },
          },
        },
        orderBy: { number: "asc" },
      });
      const images = await readRoomImages(rooms.map((room) => room.id));
      return Response.json(rooms.map((room) => roomDto({ ...room, image: images.get(room.id) })));
    }
    const hotelId = await listHotelId(session, hotelIdParam);
    if (hotelId === null) return Response.json([]);
    const rooms = await prisma.room.findMany({
      where: hotelId ? { hotelId } : {},
      include: {
        bookings: {
          where: { status: { in: ["confirmed", "checked-in"] }, checkOut: { gte: todayStamp() } },
          select: { checkIn: true, checkOut: true },
        },
      },
      orderBy: { number: "asc" },
    });
    const images = await readRoomImages(rooms.map((room) => room.id));
    return Response.json(rooms.map((room) => roomDto({ ...room, image: images.get(room.id) })));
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
      image?: string;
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
    if (body.image?.trim()) await writeRoomImage(room.id, body.image.trim());
    return Response.json(roomDto({ ...room, image: body.image?.trim() || "" }));
  } catch (error) {
    return catchRoute(error);
  }
}
