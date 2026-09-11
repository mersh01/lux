import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { hotelDto, hotelInclude } from "@/lib/serializers";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { readReviewImages, writeReviewImages } from "@/lib/reviewImageStore";

function reviewPayload(
  row: {
    id: string;
    hotelId: string;
    userId: string;
    rating: number;
    comment: string;
    createdAt: Date;
    user: { name: string };
    hotel?: { name: string; nameAm: string; nameOm: string; image: string };
  },
  images: string[],
  sessionId?: string | null,
) {
  return {
    id: row.id,
    hotelId: row.hotelId,
    hotelName: row.hotel?.name,
    hotelNameAm: row.hotel?.nameAm,
    hotelNameOm: row.hotel?.nameOm,
    hotelImage: row.hotel?.image,
    userName: row.user.name,
    rating: row.rating,
    comment: row.comment,
    images,
    createdAt: row.createdAt.toISOString(),
    mine: sessionId === row.userId,
  };
}

export async function GET(request: Request) {
  try {
    const session = await requireSession().catch(() => null);
    const hotelId = new URL(request.url).searchParams.get("hotelId");
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    if (hotelId) {
      const hotel = await prisma.hotel.findUnique({
        where: { id: hotelId },
        select: { lat: true, lng: true, address: true },
      });
      if (!hotel) return jsonError("Hotel not found", 404);
      if (!visibleInCity(viewer, hotel)) return Response.json([]);
      const rows = await prisma.review.findMany({
        where: { hotelId },
        include: { user: { select: { name: true } }, hotel: { select: { name: true, nameAm: true, nameOm: true, image: true } } },
        orderBy: { createdAt: "desc" },
      });
      const photos = await readReviewImages(rows.map((row) => row.id));
      return Response.json(rows.map((row) => reviewPayload(row, photos.get(row.id) ?? [], session?.id)));
    }
    const hotels = await prisma.hotel.findMany({ select: { id: true, lat: true, lng: true, address: true } });
    const visibleIds = hotels.filter((hotel) => visibleInCity(viewer, hotel)).map((hotel) => hotel.id);
    if (!visibleIds.length) return Response.json([]);
    const rows = await prisma.review.findMany({
      where: { hotelId: { in: visibleIds } },
      include: { user: { select: { name: true } }, hotel: { select: { name: true, nameAm: true, nameOm: true, image: true } } },
      orderBy: { createdAt: "desc" },
      take: 80,
    });
    const photos = await readReviewImages(rows.map((row) => row.id));
    return Response.json(rows.map((row) => reviewPayload(row, photos.get(row.id) ?? [], session?.id)));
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
    const existing = await prisma.review.findUnique({
      where: { hotelId_userId: { hotelId: body.hotelId, userId: session.id } },
    });
    const rating = Math.round(body.rating);
    const rawComment = body.comment;
    const hasCommentField = typeof rawComment === "string";
    const comment = hasCommentField ? rawComment.trim() : (existing?.comment ?? "");
    if (hasCommentField && !comment) return jsonError("reviews.needComment", 400);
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
    if (body.images) await writeReviewImages(row.id, body.images);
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
