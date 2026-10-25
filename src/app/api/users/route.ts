import bcrypt from "bcryptjs";
import { catchRoute, jsonError, PASSWORD_MIN, publicUser, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ALL_ROLES, type Role } from "@/lib/types";
import { isStaffRole } from "@/lib/staff";
import { parseFeatures, staffModulesForFeatures } from "@/lib/features";
import {
  assertPerm,
  clampPermsToModules,
  defaultsForJob,
  parsePerms,
  parsePermsBody,
  stringifyPerms,
} from "@/lib/permissions";
import { hotelActor } from "@/lib/hotelActor";

async function clampStaffPermissions(hotelId: string | null, staffRole: string, permissionsJson: string) {
  if (!hotelId) return permissionsJson;
  const hotel = await prisma.hotel.findUnique({
    where: { id: hotelId },
    select: { enabledFeatures: true },
  });
  if (!hotel) return permissionsJson;
  const allowed = staffModulesForFeatures(parseFeatures(hotel.enabledFeatures));
  return stringifyPerms(clampPermsToModules(parsePerms(permissionsJson, staffRole), allowed));
}

export async function GET() {
  try {
    const session = await requireSession(["admin", "hotel_owner", "hotel_staff"]);
    if (session.role === "admin") {
      const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } });
      return Response.json(users.map(publicUser));
    }
    const actor = await hotelActor(["hotel_owner", "hotel_staff"]);
    assertPerm(actor, "staff", "read");
    const hotelId = actor.assignedHotelId;
    if (!hotelId) return Response.json([]);
    const users = await prisma.user.findMany({
      where: {
        OR: [{ hotelId }, { ownedHotels: { some: { id: hotelId } } }],
      },
    });
    return Response.json(users.map(publicUser));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["admin", "hotel_owner", "hotel_staff"]);
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
      role?: Role;
      hotelId?: string;
      staffRole?: string;
      permissions?: unknown;
    };
    if (!body.name?.trim() || !body.email?.trim() || !body.password || body.password.length < PASSWORD_MIN) {
      return jsonError(`Name, email, and a password of ${PASSWORD_MIN}+ characters are required`, 400);
    }
    const staffRole = isStaffRole(body.staffRole) ? body.staffRole : "general";
    let permissions =
      parsePermsBody(body.permissions, staffRole) ?? stringifyPerms(defaultsForJob(staffRole));
    let role: Role = body.role && ALL_ROLES.includes(body.role) ? body.role : "hotel_staff";
    let hotelId: string | null = null;
    if (session.role === "admin" && role === "hotel_owner") {
      if (!body.hotelId) return jsonError("A hotel is required for a hotel owner", 400);
      const hotel = await prisma.hotel.findUnique({ where: { id: body.hotelId }, select: { id: true } });
      if (!hotel) return jsonError("Hotel not found", 404);
      hotelId = hotel.id;
    }
    if (session.role === "hotel_owner" || session.role === "hotel_staff") {
      const actor = await hotelActor(["hotel_owner", "hotel_staff"]);
      assertPerm(actor, "staff", "create");
      hotelId = actor.assignedHotelId;
      role = staffRole === "rider" ? "delivery" : "hotel_staff";
    }
    if (role === "hotel_staff" || staffRole === "rider") {
      permissions = await clampStaffPermissions(hotelId, staffRole, permissions);
    }
    if (session.role === "admin" && (role === "hotel_staff" || staffRole === "rider")) {
      return jsonError("Restaurant staff are created by the restaurant owner", 403);
    }
    if (role === "admin" && session.role !== "admin") {
      return jsonError("Only an admin can create another admin", 403);
    }
    if (!ALL_ROLES.includes(role)) return jsonError("Invalid role", 400);
    const email = body.email.trim().toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) {
      return jsonError("An account with that email already exists", 409);
    }
    const user = await prisma.user.create({
      data: {
        name: body.name.trim(),
        email,
        phone: body.phone?.trim() || "",
        password: await bcrypt.hash(body.password, 10),
        role,
        staffRole: role === "delivery" ? "rider" : staffRole,
        permissions: role === "hotel_staff" || staffRole === "rider" ? permissions : "",
        hotelId,
      },
    });
    return Response.json(publicUser(user));
  } catch (error) {
    return catchRoute(error);
  }
}
