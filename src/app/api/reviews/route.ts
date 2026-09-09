import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { hotelDto, hotelInclude } from "@/lib/serializers";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { viewerPlace, visibleInCity } from "@/lib/placeFilter";

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as { hotelId?: string; rating?: number; comment?: string };
    if (!body.hotelId || !body.rating || body.rating < 1 || body.rating > 5) {
      return jsonError("Hotel and a rating between 1 and 5 are required", 400);
    }
    const hotel = await prisma.hotel.findUnique({ where: { id: body.hotelId }, include: hotelInclude });
    if (!hotel) return jsonError("Hotel not found", 404);
    const viewer = await viewerPlace(session.id);
    if (!visibleInCity(viewer, hotel)) return jsonError("city.blocked", 400);
    const rating = Math.round(body.rating);
    await prisma.review.upsert({
      where: { hotelId_userId: { hotelId: body.hotelId, userId: session.id } },
      create: {
        hotelId: body.hotelId,
        userId: session.id,
        rating,
        comment: body.comment?.trim() || "",
      },
      update: { rating, comment: body.comment?.trim() || "" },
    });
    const reviewer = await prisma.user.findUnique({ where: { id: session.id }, select: { name: true } });
    await notifyUsers(await hotelAudience(body.hotelId), {
      key: "notify.review",
      params: { name: reviewer?.name ?? "Customer", rating },
      href: "/hotel",
      kind: "review",
    });
    return Response.json(await hotelDto(hotel, session.id));
  } catch (error) {
    return catchRoute(error);
  }
}
