import { catchRoute, jsonError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { publicTableQrUrl } from "@/lib/publicUrl";
import type { DiningTable } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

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

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    const { id } = await ctx.params;
    const table = await prisma.diningTable.findUnique({ where: { id } });
    if (!table) return jsonError("Table not found", 404);
    if (actor.role !== "admin") {
      assertPerm(actor, "tables", "update");
      if (actor.assignedHotelId !== table.hotelId) return jsonError("staff.noTeam", 403);
    }
    const body = (await request.json()) as { active?: boolean; label?: string };
    const updated = await prisma.diningTable.update({
      where: { id },
      data: {
        ...(typeof body.active === "boolean" ? { active: body.active } : {}),
        ...(typeof body.label === "string" ? { label: body.label.trim() } : {}),
      },
    });
    return Response.json(tableDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_: Request, ctx: Ctx) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    const { id } = await ctx.params;
    const table = await prisma.diningTable.findUnique({ where: { id } });
    if (!table) return jsonError("Table not found", 404);
    if (actor.role !== "admin") {
      assertPerm(actor, "tables", "delete");
      if (actor.assignedHotelId !== table.hotelId) return jsonError("staff.noTeam", 403);
    }
    await prisma.diningTable.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
