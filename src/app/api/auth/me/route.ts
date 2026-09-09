import { canSwitchRoles, catchRoute, readSession, setSessionCookie } from "@/lib/auth";
import { mePayload } from "@/lib/me";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await readSession();
    const payload = await mePayload(session?.id ?? null);
    if (
      payload.user &&
      session &&
      ((payload.user.hotelId ?? null) !== session.hotelId ||
        payload.user.role !== session.role ||
        Boolean(payload.user.canSwitch) !== Boolean(session.switcher))
    ) {
      await setSessionCookie({
        id: payload.user.id,
        role: payload.user.role,
        hotelId: payload.user.hotelId ?? null,
        switcher: canSwitchRoles(payload.user.email),
      });
    }
    return Response.json(payload);
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await readSession();
    if (!session) return Response.json({ error: "Please sign in" }, { status: 401 });
    const body = (await request.json()) as { name?: string; phone?: string; address?: string; lat?: number; lng?: number };
    await prisma.user.update({
      where: { id: session.id },
      data: {
        ...(body.name != null ? { name: body.name.trim() } : {}),
        ...(body.phone != null ? { phone: body.phone.trim() } : {}),
        ...(body.address != null ? { address: body.address.trim() } : {}),
        ...(typeof body.lat === "number" ? { lat: body.lat } : {}),
        ...(typeof body.lng === "number" ? { lng: body.lng } : {}),
      },
    });
    return Response.json(await mePayload(session.id));
  } catch (error) {
    return catchRoute(error);
  }
}
