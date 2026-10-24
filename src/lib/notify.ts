import { prisma } from "./prisma";
import { isMsgKey, translate } from "./i18n";
import { telegramEnabled } from "./telegram/config";
import { mainKeyboard, sendMessage } from "./telegram/api";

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
  if (!telegramEnabled()) return;
  const sessions = await prisma.telegramSession.findMany({
    where: { userId: { in: ids } },
    select: { chatId: true, userId: true },
  });
  if (!sessions.length) return;
  const message = isMsgKey(input.key)
    ? translate("en", input.key, input.params)
    : input.key;
  const escapeHtml = (value: string) =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const results = await Promise.allSettled(
    sessions.map(({ chatId }) =>
      sendMessage(chatId, `<b>Lux notification</b>\n${escapeHtml(message)}`, {
        reply_markup: mainKeyboard(),
      }),
    ),
  );
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[telegram] notification delivery failed", result.reason);
    }
  }
}

export async function hotelAudience(hotelId: string) {
  const hotel = await prisma.hotel.findUnique({ where: { id: hotelId }, select: { ownerId: true } });
  const staff = await prisma.user.findMany({
    where: { hotelId, role: { in: ["hotel_owner", "hotel_staff"] } },
    select: { id: true },
  });
  return [...new Set([hotel?.ownerId, ...staff.map((row) => row.id)].filter(Boolean) as string[])];
}
