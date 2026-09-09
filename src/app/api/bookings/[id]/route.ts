import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { requireHotelScope } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { bookingDto } from "@/lib/serializers";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { readRoomImages } from "@/lib/roomImage";

type Ctx = { params: Promise<{ id: string }> };

const STATUSES = ["confirmed", "checked-in", "checked-out"] as const;

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") {
      const actor = await hotelActor(["hotel_owner", "hotel_staff"]);
      assertPerm(actor, "rooms", "update");
    }
    const { id } = await ctx.params;
    const body = (await request.json()) as { status?: string; collectPay?: boolean };
    if (body.collectPay) {
      const existing = await prisma.booking.findUnique({ where: { id } });
      if (!existing) return jsonError("Booking not found", 404);
      await requireHotelScope(session, existing.hotelId);
      const booking = await prisma.booking.update({
        where: { id },
        data: { paymentStatus: "paid" },
        include: { room: { select: { number: true, type: true } } },
      });
      const images = await readRoomImages([booking.roomId]);
      return Response.json(bookingDto({ ...booking, room: { ...booking.room, image: images.get(booking.roomId) } }));
    }
    if (!body.status || !STATUSES.includes(body.status as (typeof STATUSES)[number])) {
      return jsonError("status is required", 400);
    }
    const existing = await prisma.booking.findUnique({ where: { id } });
    if (!existing) return jsonError("Booking not found", 404);
    await requireHotelScope(session, existing.hotelId);
    const booking = await prisma.booking.update({
      where: { id },
      data: {
        status: body.status,
        ...(body.status === "checked-out" && existing.paymentStatus !== "paid"
          ? { paymentStatus: "paid" }
          : {}),
      },
      include: { room: { select: { number: true, type: true } } },
    });
    if (body.status === "checked-out") {
      await prisma.room.update({ where: { id: booking.roomId }, data: { status: "cleaning" } });
    }
    if (body.status === "checked-in") {
      await prisma.room.update({ where: { id: booking.roomId }, data: { status: "occupied" } });
    }
    const images = await readRoomImages([booking.roomId]);
    return Response.json(bookingDto({ ...booking, room: { ...booking.room, image: images.get(booking.roomId) } }));
  } catch (error) {
    return catchRoute(error);
  }
}
