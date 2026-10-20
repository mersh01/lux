import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { hotelDto, hotelInclude } from "@/lib/serializers";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { reviewEligibility } from "@/lib/reviewAccess";
import { readReviewImages, writeReviewImages } from "@/lib/reviewImageStore";
import type { HotelReview, ReviewHub, ReviewPhoto } from "@/lib/types";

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
): HotelReview {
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
    const query = new URL(request.url).searchParams;
    const hotelId = query.get("hotelId");
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    if (hotelId) {
      const hotel = await prisma.hotel.findUnique({
        where: { id: hotelId },
        include: hotelInclude,
      });
      if (!hotel) return jsonError("Hotel not found", 404);
      const desk =
        session &&
        (session.role === "admin" ||
          session.role === "hotel_owner" ||
          session.role === "hotel_staff") &&
        (session.role === "admin" || session.hotelId === hotel.id || hotel.ownerId === session.id);
      if (!desk && !visibleInCity(viewer, hotel)) {
        if (query.get("hub") === "1") return jsonError("city.blocked", 403);
        return Response.json([]);
      }
      const rows = await prisma.review.findMany({
        where: { hotelId },
        include: { user: { select: { name: true } }, hotel: { select: { name: true, nameAm: true, nameOm: true, image: true } } },
        orderBy: { createdAt: "desc" },
      });
      const photos = await readReviewImages(rows.map((row) => row.id));
      const list = rows.map((row) => reviewPayload(row, photos.get(row.id) ?? [], session?.id));
      if (query.get("gallery") === "1") {
        const gallery: ReviewPhoto[] = list.flatMap((row) =>
          row.images.map((src) => ({
            src,
            reviewId: row.id,
            userName: row.userName,
            createdAt: row.createdAt,
            comment: row.comment,
            rating: row.rating,
          })),
        );
        return Response.json({ gallery });
      }
      if (query.get("hub") !== "1") return Response.json(list);

      const dto = await hotelDto(hotel, session?.id);
      const stars = query.get("stars");
      const photosOnly = query.get("photos") === "1";
      const sort = query.get("sort") || "recent";
      const offset = Math.max(0, Number(query.get("offset") || 0));
      const limit = Math.min(20, Math.max(1, Number(query.get("limit") || 6)));
      let filtered = list.filter((row) => (photosOnly ? row.images.length > 0 : true));
      if (stars && Number(stars) >= 1 && Number(stars) <= 5) {
        filtered = filtered.filter((row) => row.rating === Number(stars));
      }
      if (sort === "high") filtered = [...filtered].sort((a, b) => b.rating - a.rating || b.createdAt.localeCompare(a.createdAt));
      else if (sort === "low") filtered = [...filtered].sort((a, b) => a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
      const buckets = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const row of list) buckets[row.rating as 1 | 2 | 3 | 4 | 5] += 1;
      const gallery: ReviewPhoto[] = list.flatMap((row) =>
        row.images.map((src) => ({
          src,
          reviewId: row.id,
          userName: row.userName,
          createdAt: row.createdAt,
          comment: row.comment,
          rating: row.rating,
        })),
      );
      const access = session ? await reviewEligibility(session.id, hotelId) : { canCreate: false, canEdit: false, needOrder: true };
      const pack: ReviewHub = {
        reviews: filtered.slice(offset, offset + limit),
        total: filtered.length,
        summary: {
          rating: dto.rating,
          count: dto.reviews,
          buckets,
          photoCount: gallery.length,
        },
        gallery: gallery.slice(0, 6),
        canReview: access.canCreate,
        canEdit: access.canEdit,
        needOrder: access.needOrder,
        mine: list.find((row) => row.mine) ?? null,
      };
      return Response.json(pack);
    }
    const hotels = await prisma.hotel.findMany({ select: { id: true, lat: true, lng: true, address: true } });
    const visibleIds =
      session?.role === "admin"
        ? hotels.map((hotel) => hotel.id)
        : hotels.filter((hotel) => visibleInCity(viewer, hotel)).map((hotel) => hotel.id);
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
    const access = await reviewEligibility(session.id, body.hotelId);
    const existing = await prisma.review.findUnique({
      where: { hotelId_userId: { hotelId: body.hotelId, userId: session.id } },
    });
    if (!existing && !access.canCreate) {
      return jsonError(access.waitingOnOrder ? "reviews.needOrderDone" : "reviews.needOrder", 400);
    }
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
      href: "/hotel/reviews",
      kind: "review",
    });
    const fresh = await prisma.hotel.findUnique({ where: { id: body.hotelId }, include: hotelInclude });
    return Response.json(await hotelDto(fresh ?? hotel, session.id));
  } catch (error) {
    return catchRoute(error);
  }
}
