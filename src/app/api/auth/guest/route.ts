import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { catchRoute, jsonError, setSessionCookie } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";
import { clientKey, rateLimit } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    if (!rateLimit(clientKey(request, "guest"), 20, 60 * 60 * 1000)) {
      return jsonError("auth.rateLimit", 429);
    }
    const body = (await request.json().catch(() => ({}))) as { tableToken?: string; name?: string };
    const token = body.tableToken?.trim() || "";
    if (token) {
      const table = await prisma.diningTable.findFirst({ where: { token, active: true } });
      if (!table) return jsonError("table.invalid", 400);
    }

    const id = randomBytes(8).toString("hex");
    const user = await prisma.user.create({
      data: {
        name: body.name?.trim() || "Guest",
        email: `guest-${id}@guest.lux`,
        phone: "",
        password: await bcrypt.hash(randomBytes(24).toString("hex"), 8),
        role: "customer",
        address: token ? `Table ${token}` : "",
      },
    });

    const sessionToken = await setSessionCookie({ id: user.id, role: "customer", hotelId: null });
    return Response.json({ ...(await mePayload(user.id)), token: sessionToken });
  } catch (error) {
    return catchRoute(error);
  }
}
