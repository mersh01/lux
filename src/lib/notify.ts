import { prisma } from "./prisma";

export async function notifyUsers(
  userIds: (string | null | undefined)[],
  input: { key: string; params?: Record<string, string | number>; href?: string; kind?: string },
) {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({
      userId,
      key: input.key,
      params: JSON.stringify(input.params ?? {}),
      href: input.href ?? "",
      kind: input.kind ?? "info",
    })),
  });
}

export async function hotelAudience(hotelId: string) {
  const hotel = await prisma.hotel.findUnique({ where: { id: hotelId }, select: { ownerId: true } });
  const staff = await prisma.user.findMany({
    where: { hotelId, role: { in: ["hotel_owner", "hotel_staff"] } },
    select: { id: true },
  });
  return [...new Set([hotel?.ownerId, ...staff.map((row) => row.id)].filter(Boolean) as string[])];
}
