import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { sendMessage } from "@/lib/telegram/api";
import { telegramEnabled } from "@/lib/telegram/config";

export function generateWebPassword() {
  // Readable temporary password (no ambiguous chars).
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i++) out += alphabet[bytes[i]! % alphabet.length];
  return out;
}

/** Find Telegram chat for a Lux customer and DM them a website password. */
export async function sendPasswordViaTelegram(userId: string, password: string) {
  if (!telegramEnabled()) {
    throw Object.assign(new Error("auth.telegramUnavailable"), { status: 503 });
  }
  const session = await prisma.telegramSession.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { chatId: true },
  });
  if (!session?.chatId) {
    throw Object.assign(new Error("auth.telegramNotLinked"), { status: 400 });
  }
  await sendMessage(
    session.chatId,
    `<b>Lux website password</b>\n\nYour account already existed from Telegram orders.\nUse this password to sign in on the website:\n\n<code>${password}</code>\n\nEmail: the one you used at signup.\nYou can change it later after signing in.`,
  );
  return session.chatId;
}
