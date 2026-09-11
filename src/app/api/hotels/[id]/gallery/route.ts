import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { coordsFromUrl, livePlace, viewerPlace, visibleInCity } from "@/lib/placeFilter";
import { appendHotelGallery, readHotelGallery } from "@/lib/hotelGallery";
import { isAllowedReviewImage } from "@/lib/reviewImages";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const session = await requireSession().catch(() => null);
    const hotel = await prisma.hotel.findUnique({ where: { id }, select: { lat: true, lng: true, address: true } });
    if (!hotel) return jsonError("Hotel not found", 404);
    const viewer = livePlace(await viewerPlace(session?.id ?? null), coordsFromUrl(request.url));
    if (!visibleInCity(viewer, hotel)) return jsonError("city.blocked", 400);
    return Response.json({ images: await readHotelGallery(id) });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession(["customer"]);
    const { id } = await context.params;
    const body = (await request.json()) as { image?: string; lat?: number; lng?: number };
    const hotel = await prisma.hotel.findUnique({ where: { id }, select: { lat: true, lng: true, address: true } });
    if (!hotel) return jsonError("Hotel not found", 404);
    const live = Number.isFinite(body.lat) && Number.isFinite(body.lng) ? { lat: Number(body.lat), lng: Number(body.lng) } : coordsFromUrl(request.url);
    const viewer = livePlace(await viewerPlace(session.id), live);
    if (!visibleInCity(viewer, hotel)) return jsonError("city.blocked", 400);
    if (!body.image || !isAllowedReviewImage(body.image)) return jsonError("reviews.photoFail", 400);
    return Response.json({ images: await appendHotelGallery(id, body.image) });
  } catch (error) {
    return catchRoute(error);
  }
}
