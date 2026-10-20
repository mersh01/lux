import { prisma } from "@/lib/prisma";

export type BotCartLine = { menuItemId: string; name: string; price: number; quantity: number };

export type BotStep =
  | "need_phone"
  | "browsing_hotels"
  | "browsing_menu"
  | "need_fulfillment"
  | "need_address"
  | "need_email"
  | "confirming";

export type BotSession = {
  chatId: string;
  userId: string | null;
  step: BotStep;
  name: string;
  phone: string;
  hotelId: string;
  cart: BotCartLine[];
  address: string;
  orderType: "delivery" | "pickup" | "dine-in";
  menuPage: number;
};

function parseCart(raw: string): BotCartLine[] {
  try {
    const parsed = JSON.parse(raw) as BotCartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function asStep(value: string): BotStep {
  const allowed: BotStep[] = [
    "need_phone",
    "browsing_hotels",
    "browsing_menu",
    "need_fulfillment",
    "need_address",
    "need_email",
    "confirming",
  ];
  return allowed.includes(value as BotStep) ? (value as BotStep) : "need_phone";
}

export async function getSession(chatId: number | string): Promise<BotSession> {
  const id = String(chatId);
  const row = await prisma.telegramSession.upsert({
    where: { chatId: id },
    create: { chatId: id, step: "need_phone" },
    update: {},
  });
  return {
    chatId: row.chatId,
    userId: row.userId,
    step: asStep(row.step),
    name: row.name,
    phone: row.phone,
    hotelId: row.hotelId,
    cart: parseCart(row.cartJson),
    address: row.address,
    orderType:
      row.orderType === "pickup" || row.orderType === "dine-in" ? row.orderType : "delivery",
    menuPage: row.menuPage,
  };
}

export async function saveSession(
  chatId: number | string,
  patch: Partial<Omit<BotSession, "chatId" | "cart">> & { cart?: BotCartLine[] },
) {
  const id = String(chatId);
  await prisma.telegramSession.update({
    where: { chatId: id },
    data: {
      ...(patch.userId !== undefined ? { userId: patch.userId } : {}),
      ...(patch.step !== undefined ? { step: patch.step } : {}),
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.hotelId !== undefined ? { hotelId: patch.hotelId } : {}),
      ...(patch.cart !== undefined ? { cartJson: JSON.stringify(patch.cart) } : {}),
      ...(patch.address !== undefined ? { address: patch.address } : {}),
      ...(patch.orderType !== undefined ? { orderType: patch.orderType } : {}),
      ...(patch.menuPage !== undefined ? { menuPage: patch.menuPage } : {}),
    },
  });
}

export async function resetCart(chatId: number | string) {
  await saveSession(chatId, {
    cart: [],
    hotelId: "",
    address: "",
    orderType: "delivery",
    menuPage: 0,
    step: "browsing_hotels",
  });
}
