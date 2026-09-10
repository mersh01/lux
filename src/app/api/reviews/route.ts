import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { hotelDto, hotelInclude } from "@/lib/serializers";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { readReviewImages, writeReviewImages } from "@/lib/reviewImageStore";
export async function GET(request: Request) {
  try {
    const session = await requireSession().catch(() => null);
    const hotelId = new URL(request.url).searchParams.get("hotelId");
    if (!hotelId) return jsonError("Hotel is required", 400);
    const hotel = await prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { lat: true, lng: true, address: true },
    });
    if (!hotel) return jsonError("Hotel not found", 404);
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    if (!visibleInCity(viewer, hotel)) return Response.json([]);
    const rows = await prisma.review.findMany({
      where: { hotelId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });
    const photos = await readReviewImages(rows.map((row) => row.id));
    return Response.json(
      rows.map((row) => ({
        id: row.id,
        hotelId: row.hotelId,
        userName: row.user.name,
        rating: row.rating,
        comment: row.comment,
        images: photos.get(row.id) ?? [],
        createdAt: row.createdAt.toISOString(),
        mine: session?.id === row.userId,
      })),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as {
      hotelId?: string;
      rating?: number;
      comment?: string;
      images?: string[];
      lat?: number;
      lng?: number;
    };
    if (!body.hotelId || !body.rating || body.rating < 1 || body.rating > 5) {
      return jsonError("Hotel and a rating between 1 and 5 are required", 400);
    }
    const hotel = await prisma.hotel.findUnique({ where: { id: body.hotelId }, include: hotelInclude });
    if (!hotel) return jsonError("Hotel not found", 404);
    const live = Number.isFinite(body.lat) && Number.isFinite(body.lng) ? { lat: Number(body.lat), lng: Number(body.lng) } : coordsFromUrl(request.url);
    const viewer = livePlace(await viewerPlace(session.id), live);
    if (!visibleInCity(viewer, hotel)) return jsonError("city.blocked", 400);
    const rating = Math.round(body.rating);
    const comment = body.comment?.trim() || "";
    if (!comment) return jsonError("reviews.needComment", 400);
    const row = await prisma.review.upsert({
      where: { hotelId_userId: { hotelId: body.hotelId, userId: session.id } },
      create: {
        hotelId: body.hotelId,
        userId: session.id,
        rating,
        comment,
      },
      update: { rating, comment },
    });
    await writeReviewImages(row.id, body.images ?? []);
    const reviewer = await prisma.user.findUnique({ where: { id: session.id }, select: { name: true } });
    await notifyUsers(await hotelAudience(body.hotelId), {
      key: "notify.review",
      params: { name: reviewer?.name ?? "Customer", rating },
      href: "/hotel",
      kind: "review",
    });
    const fresh = await prisma.hotel.findUnique({ where: { id: body.hotelId }, include: hotelInclude });
    return Response.json(await hotelDto(fresh ?? hotel, session.id));
  } catch (error) {
    return catchRoute(error);
  }
}
