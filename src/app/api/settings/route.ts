import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { getSettings, parseSettingsBody, setSettingsCache } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireSession(["admin", "hotel_owner", "hotel_staff", "delivery", "customer"]);
    return Response.json(await getSettings());
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireSession(["admin"]);
    const body = (await request.json()) as Record<string, unknown>;
    const next = parseSettingsBody(body);
    await prisma.$transaction(
      Object.entries(next).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          create: { key, value: String(value) },
          update: { value: String(value) },
        }),
      ),
    );
    setSettingsCache(next);
    return Response.json(next);
  } catch (error) {
    return catchRoute(error);
  }
}
