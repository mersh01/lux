import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { catchRoute, jsonError, PASSWORD_MIN, publicUser, setSessionCookie } from "@/lib/auth";
import type { Role } from "@/lib/types";

export async function GET() {
  try {
    const adminCount = await prisma.user.count({ where: { role: "admin" } });
    return Response.json({ needsSetup: adminCount === 0 });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string; email?: string; password?: string };
    if (!body.name?.trim() || !body.email?.trim() || !body.password || body.password.length < PASSWORD_MIN) {
      return jsonError(`Name, email, and a password of ${PASSWORD_MIN}+ characters are required`, 400);
    }
    const email = body.email.trim().toLowerCase();
    const user = await prisma.$transaction(async (tx) => {
      const adminCount = await tx.user.count({ where: { role: "admin" } });
      if (adminCount > 0) {
        throw Object.assign(new Error("Setup is already complete"), { status: 400 });
      }
      return tx.user.create({
        data: {
          name: body.name!.trim(),
          email,
          password: await bcrypt.hash(body.password!, 10),
          role: "admin" satisfies Role,
        },
      });
    });
    await setSessionCookie({ id: user.id, role: "admin", hotelId: null });
    return Response.json({
      user: publicUser(user),
      cart: [],
      cartTotal: 0,
      activeOrderCount: 0,
      needsSetup: false,
    });
  } catch (error) {
    return catchRoute(error);
  }
}
