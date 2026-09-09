import { catchRoute, canSwitchRoles, jsonError, requireSession, setSessionCookie } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { ALL_ROLES, type Role } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user || !canSwitchRoles(user.email)) {
      return jsonError("This account cannot switch roles", 403);
    }
    const body = (await request.json()) as { role?: string };
    const role = body.role as Role | undefined;
    if (!role || !ALL_ROLES.includes(role)) return jsonError("Invalid role", 400);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { role },
    });
    await setSessionCookie({
      id: updated.id,
      role,
      hotelId: updated.hotelId,
      switcher: true,
    });
    return Response.json(await mePayload(updated.id));
  } catch (error) {
    return catchRoute(error);
  }
}
