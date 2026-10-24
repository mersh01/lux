import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasFeature } from "@/lib/features";
import { bookingDto, hotelIdFor } from "@/lib/serializers";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { isCash, isPaymentMethod } from "@/lib/payment";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { readRoomImages } from "@/lib/roomImage";
import { nightsBetween, stayIsOpen, todayStamp } from "@/lib/roomAvailability";
import { getSettings } from "@/lib/settings";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const hotelIdParam = new URL(request.url).searchParams.get("hotelId");
    if (session.role === "customer") {
      const bookings = await prisma.booking.findMany({
        where: { customerId: session.id, ...(hotelIdParam ? { hotelId: hotelIdParam } : {}) },
        include: { room: { select: { number: true, type: true } } },
        orderBy: { createdAt: "desc" },
      });
      const images = await readRoomImages(bookings.map((booking) => booking.roomId));
      return Response.json(
        bookings.map((booking) => bookingDto({ ...booking, room: { ...booking.room, image: images.get(booking.roomId) } })),
      );
    }
    if (session.role !== "admin" && session.role !== "hotel_owner" && session.role !== "hotel_staff") {
      return jsonError("Not allowed for this role", 403);
    }
    const actor =
      session.role === "admin" ? null : await hotelActor(["hotel_owner", "hotel_staff"]);
    if (actor) {
      assertPerm(actor, "rooms", "read");
      if (!actor.assignedHotelId) return Response.json([]);
      if (hotelIdParam && hotelIdParam !== actor.assignedHotelId) {
        return jsonError("This record belongs to another hotel", 403);
      }
    }
    const hotelId = actor?.assignedHotelId ?? hotelIdParam;
    const bookings = await prisma.booking.findMany({
      where: hotelId ? { hotelId } : {},
      include: { room: { select: { number: true, type: true } } },
      orderBy: { createdAt: "desc" },
    });
    const images = await readRoomImages(bookings.map((booking) => booking.roomId));
    return Response.json(
      bookings.map((booking) => bookingDto({ ...booking, room: { ...booking.room, image: images.get(booking.roomId) } })),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin", "customer"]);
    const body = (await request.json()) as {
      roomId?: string;
      guestName?: string;
      guestPhone?: string;
      checkIn?: string;
      checkOut?: string;
      paymentMethod?: string;
    };
    if (!body.roomId || !body.checkIn || !body.checkOut) {
      return jsonError("Room, check-in, and check-out are required", 400);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(body.checkOut)) {
      return jsonError("book.invalidDates", 400);
    }
    if (body.checkIn < todayStamp()) return jsonError("book.past", 400);
    const nights = nightsBetween(body.checkIn, body.checkOut);
    if (nights < 1) return jsonError("book.invalidDates", 400);
    const room = await prisma.room.findUnique({
      where: { id: body.roomId },
      include: {
        hotel: {
          select: {
            lat: true,
            lng: true,
            address: true,
            comingSoon: true,
            kind: true,
            enabledFeatures: true,
          },
        },
      },
    });
    if (!room) return jsonError("Room not found", 404);
    if (room.hotel.comingSoon && session.role === "customer") return jsonError("comingSoon", 400);
    if (session.role === "customer") {
      const platform = await getSettings();
      if (platform.enableHotels === false) return jsonError("settings.hotelsOff", 400);
      if (room.hotel.kind === "restaurant" || !hasFeature(room.hotel, "rooms")) {
        return jsonError("book.closed", 400);
      }
      const viewer = await viewerPlace(session.id);
      if (!visibleInCity(viewer, room.hotel)) return jsonError("city.blocked", 400);
    } else {
      const actor = session.role === "admin" ? null : await hotelActor(["hotel_owner", "hotel_staff"]);
      if (actor) assertPerm(actor, "rooms", "create");
      const hotelId = session.role === "admin" ? room.hotelId : actor?.assignedHotelId ?? (await hotelIdFor(session.id, session.hotelId));
      if (!hotelId || hotelId !== room.hotelId) return jsonError("This record belongs to another hotel", 403);
    }
    if (room.status === "maintenance") {
      return jsonError("book.closed", 400);
    }
    const taken = await prisma.booking.findMany({
      where: {
        roomId: room.id,
        status: { in: ["confirmed", "checked-in"] },
      },
      select: { checkIn: true, checkOut: true },
    });
    if (!stayIsOpen(body.checkIn, body.checkOut, taken)) return jsonError("book.overlap", 400);
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    const method = isPaymentMethod(body.paymentMethod) ? body.paymentMethod : "cash";
    const booking = await prisma.booking.create({
      data: {
        hotelId: room.hotelId,
        roomId: room.id,
        customerId: session.role === "customer" ? session.id : null,
        guestName: body.guestName?.trim() || user?.name || "Guest",
        guestPhone: body.guestPhone?.trim() || user?.phone || "",
        checkIn: body.checkIn,
        checkOut: body.checkOut,
        nights,
        total: nights * room.price,
        status: "confirmed",
        paymentMethod: method,
        paymentStatus: isCash(method) ? "unpaid" : "pending",
      },
      include: { room: { select: { number: true, type: true } } },
    });
    const images = await readRoomImages([booking.roomId]);
    await notifyUsers(await hotelAudience(room.hotelId), {
      key: "notify.booking",
      params: { name: booking.guestName, room: booking.room.number },
      href: "/hotel/rooms",
      kind: "booking",
    });
    return Response.json(bookingDto({ ...booking, room: { ...booking.room, image: images.get(booking.roomId) } }));
  } catch (error) {
    return catchRoute(error);
  }
}
