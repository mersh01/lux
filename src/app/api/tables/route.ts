import { randomBytes } from "crypto";
import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { publicTableQrUrl } from "@/lib/publicUrl";
import type { DiningTable } from "@/lib/types";

function tableDto(row: { id: string; hotelId: string; label: string; token: string; active: boolean }): DiningTable {
  const qrPath = `/q/${row.token}`;
  return {
    id: row.id,
    hotelId: row.hotelId,
    label: row.label,
    token: row.token,
    active: row.active,
    qrPath,
    qrUrl: publicTableQrUrl(qrPath),
  };
}

export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get("token");
    if (token) {
      const table = await prisma.diningTable.findFirst({
        where: { token, active: true },
        include: {
          hotel: {
            select: {
              id: true,
              name: true,
              nameAm: true,
              nameOm: true,
              image: true,
              address: true,
              comingSoon: true,
              acceptsDineIn: true,
            },
          },
        },
      });
      if (!table) return jsonError("table.invalid", 404);
      return Response.json({ table: tableDto(table), hotel: table.hotel });
    }
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (session.role !== "admin") assertPerm(actor, "tables", "read");
    const hotelId = actor.assignedHotelId;
    if (!hotelId && session.role !== "admin") return Response.json([]);
    const rows = await prisma.diningTable.findMany({
      where: hotelId ? { hotelId } : {},
      orderBy: { createdAt: "asc" },
    });
    return Response.json(rows.map(tableDto));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    if (actor.role !== "admin") assertPerm(actor, "tables", "create");
    const body = (await request.json()) as { label?: string; hotelId?: string };
    const hotelId = actor.role === "admin" && body.hotelId ? body.hotelId : actor.assignedHotelId;
    if (!hotelId || !body.label?.trim()) return jsonError("Table label and hotel are required", 400);
    const created = await prisma.diningTable.create({
      data: {
        hotelId,
        label: body.label.trim(),
        token: randomBytes(8).toString("hex"),
        active: true,
      },
    });
    return Response.json(tableDto(created));
  } catch (error) {
    return catchRoute(error);
  }
}
