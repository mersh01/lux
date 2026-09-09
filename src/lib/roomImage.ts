import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";

export async function writeRoomImage(id: string, image: string) {
  await prisma.$executeRaw`UPDATE "Room" SET image = ${image} WHERE id = ${id}`;
}

export async function readRoomImages(ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const rows = await prisma.$queryRaw<Array<{ id: string; image: string }>>(
    Prisma.sql`SELECT id, image FROM "Room" WHERE id IN (${Prisma.join(ids)})`,
  );
  return new Map(rows.map((row) => [row.id, row.image || ""]));
}
