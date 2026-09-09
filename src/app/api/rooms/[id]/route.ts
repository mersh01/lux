import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { requireHotelScope } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { roomDto } from "@/lib/serializers";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { readRoomImages, writeRoomImage } from "@/lib/roomImage";

type Ctx = { params: Promise<{ id: string }> };

const ROOM_STATUSES = ["available", "occupied", "cleaning", "maintenance"];

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "rooms", "update");
    const { id } = await ctx.params;
    const body = (await request.json()) as Record<string, unknown>;
    const room = await prisma.room.findUnique({ where: { id } });
    if (!room) return jsonError("Room not found", 404);
    await requireHotelScope(session, room.hotelId);
    if (typeof body.status === "string" && !ROOM_STATUSES.includes(body.status)) {
      return jsonError("Invalid status", 400);
    }
    const updated = await prisma.room.update({
      where: { id },
      data: {
        ...(typeof body.status === "string" ? { status: body.status } : {}),
        ...(typeof body.type === "string" ? { type: body.type } : {}),
        ...(typeof body.price === "number" && body.price >= 0 ? { price: body.price } : {}),
        ...(typeof body.capacity === "number" && body.capacity > 0 ? { capacity: body.capacity } : {}),
        ...(typeof body.number === "string" ? { number: body.number } : {}),
      },
    });
    if (typeof body.image === "string") await writeRoomImage(updated.id, body.image);
    const images = await readRoomImages([updated.id]);
    return Response.json(roomDto({ ...updated, image: images.get(updated.id) }));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "rooms", "delete");
    const { id } = await ctx.params;
    const room = await prisma.room.findUnique({ where: { id } });
    if (!room) return jsonError("Room not found", 404);
    await requireHotelScope(session, room.hotelId);
    await prisma.room.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
