import { catchRoute, canSwitchRoles, jsonError, setSessionCookie } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase() || "";
    if (!rateLimit(clientKey(request, `login:${email}`), 10, 15 * 60 * 1000)) {
      return jsonError("auth.rateLimit", 429);
    }
    if (!email || !body.password) return jsonError("Email and password are required", 400);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(body.password, user.password))) {
      return jsonError("Invalid email or password", 401);
    }
    await setSessionCookie({
      id: user.id,
      role: user.role as "customer",
      hotelId: user.hotelId,
      switcher: canSwitchRoles(user.email),
    });
    return Response.json(await mePayload(user.id));
  } catch (error) {
    return catchRoute(error);
  }
}
