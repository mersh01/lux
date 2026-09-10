import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import { parseReviewImages, serializeReviewImages } from "@/lib/reviewImages";

export async function writeReviewImages(id: string, images: string[]) {
  await prisma.$executeRaw`UPDATE "Review" SET images = ${serializeReviewImages(images)} WHERE id = ${id}`;
}

export async function readReviewImages(ids: string[]) {
  if (ids.length === 0) return new Map<string, string[]>();
  const rows = await prisma.$queryRaw<Array<{ id: string; images: string }>>(
    Prisma.sql`SELECT id, images FROM "Review" WHERE id IN (${Prisma.join(ids)})`,
  );
  return new Map(rows.map((row) => [row.id, parseReviewImages(row.images)]));
}
