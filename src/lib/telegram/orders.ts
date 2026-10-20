import { prisma } from "@/lib/prisma";
import { channelFromOrderSource, chapaReturnUrl, paymentRefForSource } from "@/lib/chapaReturn";
import {
  allowSimulatedPay,
  digitalAvailable,
  initializeChapa,
  orderKitchenStatus,
} from "@/lib/payment";
import { fulfillPaidOrders } from "@/lib/fulfillPayment";
import { getSettings, platformDeliveryFee } from "@/lib/settings";
import { hasChapaEmail } from "@/lib/telegram/customer";
import type { BotCartLine } from "@/lib/telegram/session";

export async function placeBotOrder(input: {
  customerId: string;
  hotelId: string;
  cart: BotCartLine[];
  orderType: "delivery" | "pickup" | "dine-in";
  address: string;
  /** Absolute origin for Chapa return/callback, e.g. https://app.example.com */
  origin?: string;
}) {
  if (!input.cart.length) throw new Error("Cart is empty");
  if (!digitalAvailable() && !allowSimulatedPay()) {
    throw new Error("Online payment is not configured. Set CHAPA_SECRET_KEY.");
  }

  const hotel = await prisma.hotel.findUnique({
    where: { id: input.hotelId },
    select: {
      id: true,
      name: true,
      comingSoon: true,
      acceptsDelivery: true,
      acceptsPickup: true,
      acceptsDineIn: true,
      deliveryMode: true,
      orderChannels: true,
    },
  });
  if (!hotel || hotel.comingSoon) throw new Error("Restaurant is not available");
  {
    const { hotelAcceptsChannel } = await import("@/lib/orderChannels");
    if (!hotelAcceptsChannel(hotel, "bot")) {
      throw new Error("This restaurant does not take Telegram bot orders");
    }
    const { getSettings } = await import("@/lib/settings");
    const { availableOrderTypes, hotelFulfillFlags } = await import("@/lib/fulfillment");
    const allowed = availableOrderTypes({
      hotelFlags: hotelFulfillFlags(hotel),
      platform: await getSettings(),
      restaurantCount: 1,
    });
    if (!allowed.includes(input.orderType as "delivery" | "pickup" | "dine-in")) {
      throw new Error("This restaurant does not accept that order type");
    }
  }
  if (input.orderType === "delivery" && !input.address.trim()) {
    throw new Error("Delivery address is required");
  }

  const user = await prisma.user.findUnique({ where: { id: input.customerId } });
  if (!user) throw new Error("Customer not found");
  if (!hasChapaEmail(user.email)) {
    throw new Error("A real email is required for Chapa payment");
  }

  const menuItems = await prisma.menuItem.findMany({
    where: {
      hotelId: input.hotelId,
      id: { in: input.cart.map((line) => line.menuItemId) },
    },
    select: { id: true, name: true, nameAm: true, nameOm: true, price: true },
  });
  const map = new Map(menuItems.map((item) => [item.id, item]));
  const lines = input.cart
    .filter((line) => map.has(line.menuItemId))
    .map((line) => {
      const item = map.get(line.menuItemId)!;
      return {
        menuItemId: item.id,
        name: item.name,
        nameAm: item.nameAm || "",
        nameOm: item.nameOm || "",
        quantity: Math.max(1, Math.floor(line.quantity)),
        price: item.price,
      };
    });
  if (!lines.length) throw new Error("No valid menu items in cart");

  const itemsTotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const settings = await getSettings();
  const deliveryFee = platformDeliveryFee(itemsTotal, input.orderType, hotel.deliveryMode, settings);
  const total = itemsTotal + deliveryFee;
  const address = input.orderType === "delivery" ? input.address.trim() : "";
  const kitchen = orderKitchenStatus("chapa");
  const paymentRef = paymentRefForSource("bot");
  const origin = (input.origin || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

  const order = await prisma.$transaction(
    async (tx) => {
      const last = await tx.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
      const number = (last?.number ?? 100) + 1;
      return tx.order.create({
        data: {
          number,
          hotelId: input.hotelId,
          customerId: input.customerId,
          status: kitchen.status,
          type: input.orderType,
          source: "bot",
          address,
          total,
          deliveryFee,
          paymentMethod: "chapa",
          paymentStatus: kitchen.paymentStatus,
          paymentRef,
          items: { create: lines },
          events: {
            create: {
              event: "created",
              toStatus: kitchen.status,
              actorId: input.customerId,
              actorRole: "customer",
              note: `bot:${input.orderType}:chapa`,
            },
          },
        },
        include: { items: true },
      });
    },
    { maxWait: 15_000, timeout: 20_000 },
  );

  if (input.orderType === "delivery") {
    await prisma.user.update({
      where: { id: input.customerId },
      data: { address },
    });
  }

  // Local/dev without Chapa: simulate paid so kitchen can test the flow.
  if (!digitalAvailable() && allowSimulatedPay()) {
    await fulfillPaidOrders(paymentRef);
    return {
      order: { ...order, paymentStatus: "paid", status: "pending" },
      hotelName: hotel.name,
      lines,
      total,
      paymentRef,
      checkoutUrl: null as string | null,
      simulated: true,
    };
  }

  const checkoutUrl = await initializeChapa({
    amount: total,
    email: user.email,
    firstName: user.name.split(" ")[0] || "Guest",
    phone: user.phone || undefined,
    txRef: paymentRef,
    returnUrl: chapaReturnUrl(origin, "bot", paymentRef),
    callbackUrl: `${origin}/api/payments/webhook`,
  });

  return {
    order,
    hotelName: hotel.name,
    lines,
    total,
    paymentRef,
    checkoutUrl,
    simulated: false,
  };
}

export async function recreateCheckoutUrl(input: {
  customerId: string;
  orderId: string;
  origin?: string;
}) {
  if (!digitalAvailable()) throw new Error("Online payment is not configured");
  const order = await prisma.order.findFirst({
    where: { id: input.orderId, customerId: input.customerId },
  });
  if (!order?.paymentRef) throw new Error("Order not found");
  if (order.paymentStatus === "paid") throw new Error("Order is already paid");
  if (order.paymentMethod !== "chapa") throw new Error("Not a Chapa order");

  const user = await prisma.user.findUnique({ where: { id: input.customerId } });
  if (!user) throw new Error("Customer not found");
  const origin = (input.origin || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

  if (order.paymentStatus === "failed") {
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: "pending" },
    });
  }

  return initializeChapa({
    amount: order.total,
    email: user.email,
    firstName: user.name.split(" ")[0] || "Guest",
    phone: user.phone || undefined,
    txRef: order.paymentRef,
    returnUrl: chapaReturnUrl(origin, channelFromOrderSource(order.source), order.paymentRef),
    callbackUrl: `${origin}/api/payments/webhook`,
  });
}

export async function latestCustomerOrder(customerId: string) {
  return prisma.order.findFirst({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    include: { hotel: { select: { name: true } }, items: true },
  });
}

export async function latestUnpaidBotOrder(customerId: string) {
  return prisma.order.findFirst({
    where: {
      customerId,
      paymentMethod: "chapa",
      paymentStatus: { in: ["pending", "failed"] },
      status: { in: ["pending", "pending_payment"] },
    },
    orderBy: { createdAt: "desc" },
  });
}
