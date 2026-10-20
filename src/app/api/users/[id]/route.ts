import bcrypt from "bcryptjs";
import { catchRoute, jsonError, PASSWORD_MIN, publicUser, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ALL_ROLES, type Role } from "@/lib/types";
import { isStaffRole } from "@/lib/staff";
import { parseFeatures, staffModulesForFeatures } from "@/lib/features";
import {
  assertPerm,
  clampPermsToModules,
  parsePerms,
  parsePermsBody,
  stringifyPerms,
  type PermAction,
} from "@/lib/permissions";
import { hotelActor } from "@/lib/hotelActor";

type Ctx = { params: Promise<{ id: string }> };

async function canEditUser(targetId: string, action: PermAction) {
  const session = await requireSession(["admin", "hotel_owner", "hotel_staff"]);
  if (session.role === "admin") return { session, hotelId: null as string | null };
  const actor = await hotelActor(["hotel_owner", "hotel_staff"]);
  assertPerm(actor, "staff", action);
  if (!actor.assignedHotelId) {
    throw Object.assign(new Error("staff.noTeam"), { status: 403 });
  }
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw Object.assign(new Error("User not found"), { status: 404 });
  const sameHotel = target.hotelId === actor.assignedHotelId;
  const isStaff = target.role === "hotel_staff" || (target.role === "delivery" && target.staffRole === "rider");
  if (!sameHotel || !isStaff) throw Object.assign(new Error("staff.noTeam"), { status: 403 });
  return { session, hotelId: actor.assignedHotelId };
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const { session } = await canEditUser(id, "update");
    const body = (await request.json()) as {
      hotelId?: string | null;
      role?: string;
      name?: string;
      phone?: string;
      staffRole?: string;
      permissions?: unknown;
      password?: string;
    };
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return jsonError("User not found", 404);
    if (body.password != null && body.password !== "") {
      if (body.password.length < PASSWORD_MIN) {
        return jsonError(`Password must be at least ${PASSWORD_MIN} characters`, 400);
      }
      // Admin may reset any account; hotel managers only their staff (already gated by canEditUser).
    }
    if (session.role !== "admin") {
      if (body.role && body.role !== existing.role && body.role !== "hotel_staff" && body.role !== "delivery") {
        return jsonError("staff.noTeam", 403);
      }
    }
    if (
      session.role === "admin" &&
      body.role === "hotel_staff" &&
      existing.role !== "hotel_staff"
    ) {
      return jsonError("Restaurant staff are created by the restaurant owner", 403);
    }
    if (body.role && !ALL_ROLES.includes(body.role as Role)) return jsonError("Invalid role", 400);
    if (existing.role === "admin" && body.role && body.role !== "admin") {
      const admins = await prisma.user.count({ where: { role: "admin" } });
      if (admins <= 1) return jsonError("users.lastAdmin", 400);
    }
    const staffRole = isStaffRole(body.staffRole) ? body.staffRole : undefined;
    let permissions = parsePermsBody(body.permissions, staffRole ?? existing.staffRole);
    const nextRole =
      staffRole === "rider" && session.role !== "admin" ? "delivery" : body.role ? body.role : undefined;
    const venueHotelId =
      session.role === "admin"
        ? body.hotelId !== undefined
          ? body.hotelId
          : existing.hotelId
        : existing.hotelId;
    if (permissions !== undefined && venueHotelId) {
      const hotel = await prisma.hotel.findUnique({
        where: { id: venueHotelId },
        select: { enabledFeatures: true },
      });
      if (hotel) {
        const allowed = staffModulesForFeatures(parseFeatures(hotel.enabledFeatures));
        permissions = stringifyPerms(
          clampPermsToModules(parsePerms(permissions, staffRole ?? existing.staffRole), allowed),
        );
      }
    }
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(session.role === "admin" && body.hotelId !== undefined ? { hotelId: body.hotelId } : {}),
        ...(nextRole ? { role: nextRole } : {}),
        ...(body.name ? { name: body.name } : {}),
        ...(body.phone != null ? { phone: body.phone } : {}),
        ...(staffRole ? { staffRole } : {}),
        ...(permissions !== undefined ? { permissions } : {}),
        ...(body.password ? { password: await bcrypt.hash(body.password, 10) } : {}),
      },
    });
    return Response.json(publicUser(user));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const { session } = await canEditUser(id, "delete");
    if (id === session.id) return jsonError("You cannot delete your own account", 400);
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return jsonError("User not found", 404);
    if (existing.role === "admin") {
      const admins = await prisma.user.count({ where: { role: "admin" } });
      if (admins <= 1) return jsonError("users.lastAdmin", 400);
    }
    await prisma.user.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
