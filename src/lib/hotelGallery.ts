import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import { isAllowedReviewImage, parseReviewImages, serializeReviewImages } from "@/lib/reviewImages";

export const MAX_GALLERY_IMAGES = 24;

export function parseGallery(raw?: string | null) {
  return parseReviewImages(raw, MAX_GALLERY_IMAGES);
}

export async function readHotelGallery(hotelId: string) {
  const rows = await prisma.$queryRaw<Array<{ gallery: string }>>(
    Prisma.sql`SELECT gallery FROM "Hotel" WHERE id = ${hotelId}`,
  );
  return parseGallery(rows[0]?.gallery);
}

export async function appendHotelGallery(hotelId: string, image: string) {
  if (!isAllowedReviewImage(image)) return parseGallery(null);
  const current = await readHotelGallery(hotelId);
  if (current.includes(image) || current.length >= MAX_GALLERY_IMAGES) return current;
  const next = [...current, image].slice(0, MAX_GALLERY_IMAGES);
  await prisma.$executeRaw`UPDATE "Hotel" SET gallery = ${serializeReviewImages(next, MAX_GALLERY_IMAGES)} WHERE id = ${hotelId}`;
  return next;
}
