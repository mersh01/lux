import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookingDto, hotelIdFor } from "@/lib/serializers";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { listHotelId } from "@/lib/access";
import { isPaymentMethod } from "@/lib/payment";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";

function nightsBetween(checkIn: string, checkOut: string) {
  const start = Date.parse(`${checkIn}T00:00:00`);
  const end = Date.parse(`${checkOut}T00:00:00`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function todayStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const hotelIdParam = new URL(request.url).searchParams.get("hotelId");
    if (session.role === "customer") {
      const bookings = await prisma.booking.findMany({
        where: { customerId: session.id, ...(hotelIdParam ? { hotelId: hotelIdParam } : {}) },
        include: { room: { select: { number: true } } },
        orderBy: { createdAt: "desc" },
      });
      return Response.json(bookings.map(bookingDto));
    }
    const hotelId = await listHotelId(session, hotelIdParam);
    if (hotelId === null) return Response.json([]);
    const bookings = await prisma.booking.findMany({
      where: hotelId ? { hotelId } : {},
      include: { room: { select: { number: true } } },
      orderBy: { createdAt: "desc" },
    });
    return Response.json(bookings.map(bookingDto));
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
      include: { hotel: { select: { lat: true, lng: true, address: true, comingSoon: true } } },
    });
    if (!room) return jsonError("Room not found", 404);
    if (room.hotel.comingSoon && session.role === "customer") return jsonError("comingSoon", 400);
    if (session.role === "customer") {
      const viewer = await viewerPlace(session.id);
      if (!visibleInCity(viewer, room.hotel)) return jsonError("city.blocked", 400);
    } else {
      const actor = session.role === "admin" ? null : await hotelActor(["hotel_owner", "hotel_staff"]);
      if (actor) assertPerm(actor, "rooms", "create");
      const hotelId = session.role === "admin" ? room.hotelId : actor?.assignedHotelId ?? (await hotelIdFor(session.id, session.hotelId));
      if (!hotelId || hotelId !== room.hotelId) return jsonError("This record belongs to another hotel", 403);
    }
    if (room.status === "maintenance" || room.status === "cleaning") {
      return jsonError("That room is not available", 400);
    }
    const overlap = await prisma.booking.findFirst({
      where: {
        roomId: room.id,
        status: { in: ["confirmed", "checked-in"] },
        checkIn: { lt: body.checkOut },
        checkOut: { gt: body.checkIn },
      },
    });
    if (overlap) return jsonError("book.overlap", 400);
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
        paymentStatus: "unpaid",
      },
      include: { room: { select: { number: true } } },
    });
    await notifyUsers(await hotelAudience(room.hotelId), {
      key: "notify.booking",
      params: { name: booking.guestName, room: booking.room.number },
      href: "/hotel/rooms",
      kind: "booking",
    });
    return Response.json(bookingDto(booking));
  } catch (error) {
    return catchRoute(error);
  }
}
