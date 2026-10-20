import { prisma } from "@/lib/prisma";
import { sendMessage } from "@/lib/telegram/api";
import { telegramEnabled } from "@/lib/telegram/config";

async function chatIdForCustomer(customerId: string) {
  if (!telegramEnabled()) return null;
  const session = await prisma.telegramSession.findFirst({
    where: { userId: customerId },
    select: { chatId: true },
  });
  return session?.chatId ?? null;
}

export async function notifyTelegramOrderPaid(order: {
  id: string;
  number: number;
  total: number;
  customerId: string;
  hotelId: string;
}) {
  const chatId = await chatIdForCustomer(order.customerId);
  if (!chatId) return;
  const hotel = await prisma.hotel.findUnique({
    where: { id: order.hotelId },
    select: { name: true },
  });
  try {
    await sendMessage(
      chatId,
      `<b>Payment received</b>\nOrder #${order.number} · ${hotel?.name || "Lux"}\nTotal: ETB ${order.total.toFixed(0)}\n\nKitchen has your order. Use /status anytime.`,
    );
  } catch (err) {
    console.error("[telegram] paid notify failed", err);
  }
}

const STATUS_COPY: Record<string, string> = {
  pending: "Kitchen received your order.",
  preparing: "Kitchen is preparing your order.",
  ready: "Your order is ready.",
  delivering: "A rider is on the way.",
  completed: "Order completed. Enjoy!",
  cancelled: "Your order was cancelled.",
};

/** Push kitchen / rider status changes to the customer's Telegram chat (if linked). */
export async function notifyTelegramOrderStatus(order: {
  number: number;
  status: string;
  customerId: string;
  hotelId: string;
}) {
  const chatId = await chatIdForCustomer(order.customerId);
  if (!chatId) return;
  const hotel = await prisma.hotel.findUnique({
    where: { id: order.hotelId },
    select: { name: true },
  });
  const line = STATUS_COPY[order.status] || `Status: ${order.status}`;
  try {
    await sendMessage(
      chatId,
      `<b>Order #${order.number}</b> · ${hotel?.name || "Lux"}\n${line}\n\n/status for details`,
    );
  } catch (err) {
    console.error("[telegram] status notify failed", err);
  }
}
