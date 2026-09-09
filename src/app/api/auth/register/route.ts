import bcrypt from "bcryptjs";
import { catchRoute, jsonError, PASSWORD_MIN, setSessionCookie } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { clientKey, rateLimit } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    if (!rateLimit(clientKey(request, "register"), 5, 60 * 60 * 1000)) {
      return jsonError("auth.rateLimit", 429);
    }
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
      role?: "customer" | "delivery";
    };
    if (!body.name?.trim() || !body.email?.trim() || !body.password || body.password.length < PASSWORD_MIN) {
      return jsonError(`Name, email, and a password of ${PASSWORD_MIN}+ characters are required`, 400);
    }
    const role =
      body.role === "delivery" && process.env.ALLOW_PUBLIC_RIDER_SIGNUP === "1" ? "delivery" : "customer";
    const email = body.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return jsonError("An account with that email already exists", 409);
    const user = await prisma.user.create({
      data: {
        name: body.name.trim(),
        email,
        phone: body.phone?.trim() || "",
        password: await bcrypt.hash(body.password, 10),
        role,
      },
    });
    await setSessionCookie({ id: user.id, role, hotelId: null });
    return Response.json(await mePayload(user.id));
  } catch (error) {
    return catchRoute(error);
  }
}
