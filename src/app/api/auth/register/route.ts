import bcrypt from "bcryptjs";
import { catchRoute, jsonError, PASSWORD_MIN, setSessionCookie } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { normalizePhone } from "@/lib/telegram/customer";
import { sendPasswordViaTelegram } from "@/lib/telegram/sendPassword";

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
      address?: string;
      role?: "customer" | "delivery";
    };
    if (!body.name?.trim() || !body.email?.trim() || !body.password || body.password.length < PASSWORD_MIN) {
      return jsonError(`Name, email, and a password of ${PASSWORD_MIN}+ characters are required`, 400);
    }
    const role =
      body.role === "delivery" && process.env.ALLOW_PUBLIC_RIDER_SIGNUP === "1" ? "delivery" : "customer";
    const email = body.email.trim().toLowerCase();
    const phone = body.phone?.trim() || "";
    const password = body.password;
    const existing = await prisma.user.findUnique({ where: { email } });

    // Already registered (Telegram bot, etc.) — save their new password and send it in Telegram.
    if (existing) {
      if (existing.role !== "customer" || role !== "customer") {
        return jsonError("auth.emailTaken", 409);
      }
      if (!rateLimit(clientKey(request, `tg-pw:${existing.id}`), 3, 15 * 60 * 1000)) {
        return jsonError("auth.rateLimit", 429);
      }

      await prisma.user.update({
        where: { id: existing.id },
        data: {
          password: await bcrypt.hash(password, 10),
          name: body.name.trim() || existing.name,
          ...(phone ? { phone: normalizePhone(phone) || phone } : {}),
        },
      });

      try {
        await sendPasswordViaTelegram(existing.id, password);
      } catch (err) {
        return catchRoute(err);
      }

      return Response.json({
        passwordSentViaTelegram: true,
        message: "auth.passwordSentTelegram",
      });
    }

    const user = await prisma.user.create({
      data: {
        name: body.name.trim(),
        email,
        phone: phone ? normalizePhone(phone) || phone : "",
        address: body.address?.trim() || "",
        password: await bcrypt.hash(password, 10),
        role,
      },
    });
    const token = await setSessionCookie({ id: user.id, role, hotelId: null });
    return Response.json({ ...(await mePayload(user.id)), token });
  } catch (error) {
    return catchRoute(error);
  }
}
