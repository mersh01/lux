import { prisma } from "@/lib/prisma";
import {
  answerCallback,
  chunkButtons,
  editMessage,
  mainKeyboard,
  phoneKeyboard,
  sendMessage,
  type TelegramCallbackQuery,
  type TelegramMessage,
  type TelegramUpdate,
} from "@/lib/telegram/api";
import { findOrCreateBotCustomer, hasChapaEmail, normalizePhone } from "@/lib/telegram/customer";
import { venueOffersFood } from "@/lib/features";
import { haversineKm, hasCoords, sameCity } from "@/lib/geo";
import { hotelAcceptsChannel } from "@/lib/orderChannels";
import { getSettings, platformDeliveryFee } from "@/lib/settings";
import {
  latestCustomerOrder,
  latestUnpaidBotOrder,
  placeBotOrder,
  recreateCheckoutUrl,
} from "@/lib/telegram/orders";
import {
  getSession,
  resetCart,
  saveSession,
  type BotCartLine,
  type BotSession,
} from "@/lib/telegram/session";

/** Fewer items per page — each dish uses two button rows (− qty +). */
const MENU_PAGE_SIZE = 4;

function etb(n: number) {
  return `ETB ${n.toFixed(0)}`;
}

function cartTotal(cart: BotCartLine[]) {
  return cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

function cartSummary(cart: BotCartLine[]) {
  if (!cart.length) return "Cart is empty.";
  return cart.map((line) => `• ${line.name} ×${line.quantity} — ${etb(line.price * line.quantity)}`).join("\n");
}

function displayName(from?: { first_name?: string; last_name?: string; username?: string }) {
  const parts = [from?.first_name, from?.last_name].filter(Boolean).join(" ").trim();
  return parts || from?.username || "Guest";
}

async function listHotels(chatId: number) {
  const session = await getSession(chatId);
  const viewer = session.userId
    ? await prisma.user.findUnique({
        where: { id: session.userId },
        select: { lat: true, lng: true, address: true },
      })
    : null;
  const settings = await getSettings();
  const hotels = await prisma.hotel.findMany({
    where: { comingSoon: false },
    select: {
      id: true,
      name: true,
      acceptsDelivery: true,
      acceptsPickup: true,
      kind: true,
      orderChannels: true,
      lat: true,
      lng: true,
      address: true,
    },
  });
  const visible = hotels
    .filter(
      (hotel) =>
        settings.enableRestaurants !== false &&
        venueOffersFood(hotel) &&
        hotelAcceptsChannel(hotel, "bot") &&
        (!hasCoords(viewer) || sameCity(viewer, hotel)),
    )
    .sort((a, b) => {
      if (!hasCoords(viewer)) return a.name.localeCompare(b.name);
      const distanceA = hasCoords(a) ? haversineKm(viewer, a) : Number.POSITIVE_INFINITY;
      const distanceB = hasCoords(b) ? haversineKm(viewer, b) : Number.POSITIVE_INFINITY;
      return distanceA - distanceB;
    });
  return visible.slice(0, 30);
}

async function showHotels(chatId: number) {
  const hotels = await listHotels(chatId);
  if (!hotels.length) {
    await sendMessage(chatId, "No restaurants are available right now. Please try again later.");
    return;
  }
  await saveSession(chatId, { step: "browsing_hotels" });
  await sendMessage(chatId, "<b>Choose a restaurant</b>", {
    reply_markup: {
      inline_keyboard: chunkButtons(
        hotels.map((hotel) => ({ text: hotel.name, callback_data: `h:${hotel.id}` })),
      ).concat([
        [
          { text: "🛒 Cart", callback_data: "cart" },
          { text: "✅ Checkout", callback_data: "checkout" },
        ],
        [
          { text: "📦 Status", callback_data: "status" },
          { text: "🗑 Cancel", callback_data: "cancel" },
        ],
      ]),
    },
  });
}

function qtyInCart(cart: BotCartLine[], menuItemId: string) {
  return cart.find((line) => line.menuItemId === menuItemId)?.quantity ?? 0;
}

function menuKeyboard(session: BotSession, items: { id: string; name: string; price: number }[], page: number, totalPages: number) {
  const rows: { text: string; callback_data: string }[][] = [];
  for (const item of items) {
    const qty = qtyInCart(session.cart, item.id);
    const label = `${item.name} — ${etb(item.price)}`.slice(0, 64);
    rows.push([{ text: label, callback_data: `i:${item.id}` }]);
    rows.push([
      { text: "−", callback_data: `m:${item.id}` },
      { text: String(qty), callback_data: `z:${item.id}` },
      { text: "+", callback_data: `a:${item.id}` },
    ]);
  }
  const nav: { text: string; callback_data: string }[] = [];
  if (page > 0) nav.push({ text: "◀ Prev", callback_data: `pg:${page - 1}` });
  if (page < totalPages - 1) nav.push({ text: "Next ▶", callback_data: `pg:${page + 1}` });
  if (nav.length) rows.push(nav);
  rows.push([
    { text: `🛒 Cart (${session.cart.reduce((n, l) => n + l.quantity, 0)})`, callback_data: "cart" },
    { text: "✅ Checkout", callback_data: "checkout" },
  ]);
  rows.push([
    { text: "↩ Restaurants", callback_data: "hotels" },
    { text: "📦 Status", callback_data: "status" },
    { text: "🗑 Cancel", callback_data: "cancel" },
  ]);
  return rows;
}

async function showMenu(chatId: number, session: BotSession, page = 0, messageId?: number) {
  if (!session.hotelId) {
    await showHotels(chatId);
    return;
  }
  const hotel = await prisma.hotel.findUnique({
    where: { id: session.hotelId },
    select: { name: true },
  });
  const items = await prisma.menuItem.findMany({
    where: { hotelId: session.hotelId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, price: true },
  });
  if (!items.length) {
    await sendMessage(chatId, "This restaurant has no menu items yet.");
    return;
  }
  const totalPages = Math.max(1, Math.ceil(items.length / MENU_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const slice = items.slice(safePage * MENU_PAGE_SIZE, safePage * MENU_PAGE_SIZE + MENU_PAGE_SIZE);
  await saveSession(chatId, { step: "browsing_menu", menuPage: safePage });

  const text = `<b>${hotel?.name || "Menu"}</b>\nPage ${safePage + 1}/${totalPages} · Total ${etb(cartTotal(session.cart))}\nUse <b>− / number / +</b> to change qty. Tap a name for details.`;
  const reply_markup = { inline_keyboard: menuKeyboard(session, slice, safePage, totalPages) };

  if (messageId) {
    try {
      await editMessage(chatId, messageId, text, { reply_markup });
      return;
    } catch {
      // Message too old / unchanged — fall through to a new message.
    }
  }
  await sendMessage(chatId, text, { reply_markup });
}

async function showCart(chatId: number, session: BotSession) {
  const text = `<b>Your cart</b>\n${cartSummary(session.cart)}\n\n<b>Total:</b> ${etb(cartTotal(session.cart))}`;
  await sendMessage(chatId, text, {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "➕ Add more", callback_data: "hotels" },
          { text: "✅ Checkout", callback_data: "checkout" },
        ],
        [
          { text: "📦 Status", callback_data: "status" },
          { text: "🗑 Cancel", callback_data: "cancel" },
        ],
      ],
    },
  });
}

async function showStatus(chatId: number, session: BotSession) {
  if (!session.userId) return;
  const order = await latestCustomerOrder(session.userId);
  if (!order) {
    await sendMessage(chatId, "No orders yet.");
    return;
  }
  const pay =
    order.paymentMethod === "chapa"
      ? `\nPayment: <b>${order.paymentStatus}</b>`
      : "";
  await sendMessage(
    chatId,
    `<b>Order #${order.number}</b>\n${order.hotel.name}\nStatus: <b>${order.status}</b>${pay}\nTotal: ${etb(order.total)}\n${order.items.map((i) => `• ${i.name} ×${i.quantity}`).join("\n")}`,
  );
}

async function askFulfillment(chatId: number, session: BotSession) {
  const hotel = await prisma.hotel.findUnique({
    where: { id: session.hotelId },
    select: { acceptsDelivery: true, acceptsPickup: true, acceptsDineIn: true },
  });
  const { availableOrderTypes, hotelFulfillFlags } = await import("@/lib/fulfillment");
  const settings = await getSettings();
  const types = availableOrderTypes({
    hotelFlags: hotelFulfillFlags(hotel ?? {}),
    platform: settings,
    restaurantCount: 1,
    tableSession: false,
  });
  if (!types.length) {
    await sendMessage(chatId, "This restaurant is not accepting orders right now.");
    return;
  }
  if (types.length === 1) {
    const orderType = types[0];
    await saveSession(chatId, { orderType });
    session = { ...session, orderType };
    if (orderType === "delivery") {
      await askAddress(chatId);
      return;
    }
    await askConfirm(chatId, { ...session, address: "", orderType });
    return;
  }
  const buttons: { text: string; callback_data: string }[] = [];
  if (types.includes("delivery")) buttons.push({ text: "🚚 Delivery", callback_data: "t:delivery" });
  if (types.includes("pickup")) buttons.push({ text: "🏪 Takeaway", callback_data: "t:pickup" });
  if (types.includes("dine-in")) buttons.push({ text: "🍽 Dine-in", callback_data: "t:dine-in" });
  await saveSession(chatId, { step: "need_fulfillment" });
  await sendMessage(chatId, `<b>How should we fulfill this order?</b>\n\n${cartSummary(session.cart)}\n\nTotal: ${etb(cartTotal(session.cart))}`, {
    reply_markup: { inline_keyboard: chunkButtons(buttons) },
  });
}

async function askAddress(chatId: number) {
  await saveSession(chatId, { step: "need_address" });
  await sendMessage(chatId, "Send your <b>delivery address</b> as a text message.");
}

async function askConfirm(chatId: number, session: BotSession) {
  await saveSession(chatId, { step: "confirming" });
  const hotel = await prisma.hotel.findUnique({
    where: { id: session.hotelId },
    select: { name: true, deliveryMode: true },
  });
  const settings = await getSettings();
  const items = cartTotal(session.cart);
  const fee = platformDeliveryFee(items, session.orderType, hotel?.deliveryMode, settings);
  const grand = items + fee;
  const where =
    session.orderType === "delivery"
      ? `Delivery to: ${session.address}`
      : "Pickup at the restaurant";
  const feeLine =
    session.orderType === "delivery"
      ? fee > 0
        ? `\nLux delivery (${settings.deliveryFeePercent}%): ${etb(fee)}`
        : "\nRestaurant delivery: no Lux fee"
      : "";
  await sendMessage(
    chatId,
    `<b>Confirm order</b>\nRestaurant: ${hotel?.name || "—"}\n${where}\nPayment: <b>Chapa</b> (Telebirr / CBE / card)\n\n${cartSummary(session.cart)}\nSubtotal: ${etb(items)}${feeLine}\n\n<b>Total: ${etb(grand)}</b>\n\nKitchen starts after payment.`,
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ Pay with Chapa", callback_data: "ok" },
            { text: "❌ Cancel", callback_data: "x" },
          ],
        ],
      },
    },
  );
}

async function askEmail(chatId: number) {
  await saveSession(chatId, { step: "need_email" });
  await sendMessage(
    chatId,
    "One more step — Chapa needs your <b>email</b> for the receipt (only once).\nSend it as a text message (example: you@gmail.com).",
  );
}

async function finishCheckout(chatId: number, session: BotSession) {
  if (!session.userId || !session.cart.length || !session.hotelId) {
    await sendMessage(chatId, "Something is missing. Start again with /restaurants.");
    return;
  }
  try {
    const result = await placeBotOrder({
      customerId: session.userId,
      hotelId: session.hotelId,
      cart: session.cart,
      orderType: session.orderType,
      address: session.address,
    });
    await resetCart(chatId);
    if (result.simulated) {
      await sendMessage(
        chatId,
        `<b>Order #${result.order.number} placed</b> (dev simulate pay)\n${result.hotelName}\n${session.orderType === "delivery" ? "Delivery" : "Pickup"}\nTotal: ${etb(result.total)}\n\nKitchen has the ticket. Use /status anytime.`,
      );
      await showHotels(chatId);
      return;
    }
    await sendMessage(
      chatId,
      `<b>Order #${result.order.number}</b>\n${result.hotelName}\n${session.orderType === "delivery" ? "Delivery" : "Pickup"}\nTotal: ${etb(result.total)}\n\nPay now — kitchen starts after Chapa confirms.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "💳 Pay with Chapa", url: result.checkoutUrl! }],
            [{ text: "🔄 Resend pay link", callback_data: `pay:${result.order.id}` }],
          ],
        },
      },
    );
  } catch (err) {
    await sendMessage(chatId, err instanceof Error ? err.message : "Could not place order.");
  }
}

async function ensurePhone(chatId: number, session: BotSession) {
  if (session.userId && session.phone) return true;
  await saveSession(chatId, { step: "need_phone" });
  await sendMessage(
    chatId,
    "Welcome to <b>Lux</b> food ordering.\n\nShare your phone number so we can place and track your order.",
    { reply_markup: phoneKeyboard() },
  );
  return false;
}

async function addItem(session: BotSession, menuItemId: string) {
  const item = await prisma.menuItem.findFirst({
    where: { id: menuItemId, hotelId: session.hotelId || undefined },
    select: { id: true, name: true, price: true, hotelId: true },
  });
  if (!item) return { ok: false as const, error: "That dish is no longer available." };
  if (session.hotelId && session.hotelId !== item.hotelId && session.cart.length) {
    return { ok: false as const, error: "Cart is for another restaurant. Clear it first." };
  }
  const cart = session.cart.map((line) => ({ ...line }));
  const existing = cart.find((line) => line.menuItemId === item.id);
  if (existing) existing.quantity += 1;
  else cart.push({ menuItemId: item.id, name: item.name, price: item.price, quantity: 1 });
  await saveSession(session.chatId, { cart, hotelId: item.hotelId, step: "browsing_menu" });
  return { ok: true as const, cart, name: item.name, qty: existing?.quantity ?? 1 };
}

async function removeItem(session: BotSession, menuItemId: string) {
  const cart = session.cart
    .map((line) =>
      line.menuItemId === menuItemId ? { ...line, quantity: line.quantity - 1 } : { ...line },
    )
    .filter((line) => line.quantity > 0);
  const qty = cart.find((line) => line.menuItemId === menuItemId)?.quantity ?? 0;
  const name = session.cart.find((line) => line.menuItemId === menuItemId)?.name || "Item";
  await saveSession(session.chatId, { cart, step: "browsing_menu" });
  return { cart, name, qty };
}

async function handleStart(chatId: number, fromName: string) {
  const existing = await getSession(chatId);
  // Returning customer with phone on file — clear cart and go straight to restaurants.
  if (existing.userId && existing.phone) {
    await resetCart(chatId);
    await saveSession(chatId, { name: fromName || existing.name, step: "browsing_hotels" });
    await sendMessage(
      chatId,
      `Hi ${fromName || existing.name}! Ready for a new order.\n\nCommands: /restaurants · /cart · /checkout · /pay · /status · /cancel`,
      { reply_markup: mainKeyboard() },
    );
    await showHotels(chatId);
    return;
  }
  await saveSession(chatId, {
    name: fromName,
    step: "need_phone",
    cart: [],
    hotelId: "",
    address: "",
    menuPage: 0,
  });
  await sendMessage(
    chatId,
    `Hi ${fromName}! Order food with <b>Lux</b>.\n\nCommands:\n/start — restart\n/restaurants — browse\n/cart — view cart\n/checkout — place order\n/pay — resend Chapa link\n/status — last order\n/cancel — clear cart`,
  );
  await sendMessage(chatId, "First, share your phone number:", { reply_markup: phoneKeyboard() });
}

async function handleContact(chatId: number, message: TelegramMessage) {
  const contact = message.contact;
  if (!contact?.phone_number) {
    await sendMessage(chatId, "Please use the Share my phone button.");
    return;
  }
  if (contact.user_id && message.from?.id && contact.user_id !== message.from.id) {
    await sendMessage(chatId, "Please share <b>your own</b> phone number.");
    return;
  }
  const name =
    [contact.first_name, contact.last_name].filter(Boolean).join(" ").trim() ||
    displayName(message.from);
  const phone = normalizePhone(contact.phone_number);
  const { user, created, needsEmail } = await findOrCreateBotCustomer({ name, phone });
  await saveSession(chatId, {
    userId: user.id,
    name: user.name,
    phone: user.phone,
    step: needsEmail ? "need_email" : "browsing_hotels",
  });
  await sendMessage(
    chatId,
    created
      ? `Welcome, ${user.name}. Phone saved: <code>${user.phone}</code>`
      : `Welcome back, ${user.name}. Phone matched: <code>${user.phone}</code>`,
    { reply_markup: mainKeyboard() },
  );
  // New accounts (or old guest accounts without a real email) ask once for Chapa.
  if (needsEmail) {
    await askEmail(chatId);
    return;
  }
  await showHotels(chatId);
}

/** Strip `@BotName` that Telegram adds when you tap a /command link. */
function normalizeBotText(text: string) {
  return text.trim().replace(/^(\/\w+)@\w+/i, "$1");
}

async function handleText(chatId: number, text: string, message: TelegramMessage) {
  const session = await getSession(chatId);
  const normalized = normalizeBotText(text);
  const raw = normalized.toLowerCase();
  // Accept "start" / "Start" without the slash (common on mobile).
  const cmd = raw === "start" ? "/start" : raw;

  if (cmd === "/start" || cmd.startsWith("/start ")) {
    const startArg = normalized.slice(6).trim().toLowerCase();
    if (startArg === "paid") {
      await sendMessage(chatId, "Payment confirmed. Use /status to track your order, or /restaurants to order again.");
      return;
    }
    if (startArg === "pay") {
      await sendMessage(chatId, "Tap /pay to open your Chapa link again, or /status to check the order.");
      return;
    }
    if (startArg !== "status") {
      await handleStart(chatId, displayName(message.from));
      return;
    }
    // start=status → fall through to /status handling below
  }

  const action = raw.startsWith("/") ? cmd.split(/\s+/)[0] : raw;
  const textActions: Record<string, string> = {
    restaurants: "/restaurants",
    cart: "/cart",
    checkout: "/checkout",
    pay: "/pay",
    status: "/status",
    cancel: "/cancel",
  };
  const effectiveCmd =
    textActions[action] ??
    (cmd.startsWith("/start") && cmd.includes("status") ? "/status" : cmd.split(/\s+/)[0]);
  if (effectiveCmd === "/cancel") {
    await resetCart(chatId);
    await sendMessage(chatId, "Cart cleared.");
    if (await ensurePhone(chatId, await getSession(chatId))) await showHotels(chatId);
    return;
  }
  if (effectiveCmd === "/restaurants" || effectiveCmd === "/menu") {
    if (!(await ensurePhone(chatId, session))) return;
    await showHotels(chatId);
    return;
  }
  if (effectiveCmd === "/cart") {
    if (!(await ensurePhone(chatId, session))) return;
    await showCart(chatId, session);
    return;
  }
  if (effectiveCmd === "/checkout") {
    if (!(await ensurePhone(chatId, session))) return;
    if (!session.cart.length) {
      await sendMessage(chatId, "Cart is empty. Pick a restaurant first.");
      await showHotels(chatId);
      return;
    }
    await askFulfillment(chatId, session);
    return;
  }
  if (effectiveCmd === "/status") {
    if (!(await ensurePhone(chatId, session))) return;
    await showStatus(chatId, session);
    return;
  }
  if (effectiveCmd === "/pay") {
    if (!(await ensurePhone(chatId, session))) return;
    if (!session.userId) return;
    const unpaid = await latestUnpaidBotOrder(session.userId);
    if (!unpaid) {
      await sendMessage(chatId, "No unpaid order. Use /checkout to place one.");
      return;
    }
    try {
      const url = await recreateCheckoutUrl({ customerId: session.userId, orderId: unpaid.id });
      await sendMessage(chatId, `<b>Order #${unpaid.number}</b> — ${etb(unpaid.total)}\nTap to pay:`, {
        reply_markup: { inline_keyboard: [[{ text: "💳 Pay with Chapa", url }]] },
      });
    } catch (err) {
      await sendMessage(chatId, err instanceof Error ? err.message : "Could not create pay link.");
    }
    return;
  }

  if (session.step === "need_phone") {
    await sendMessage(chatId, "Please tap <b>Share my phone</b> so we can continue.", {
      reply_markup: phoneKeyboard(),
    });
    return;
  }

  if (session.step === "need_address") {
    const address = text.trim();
    if (address.length < 5) {
      await sendMessage(chatId, "Please send a fuller delivery address.");
      return;
    }
    await saveSession(chatId, { address, orderType: "delivery" });
    await askConfirm(chatId, { ...session, address, orderType: "delivery" });
    return;
  }

  if (session.step === "need_email") {
    const email = text.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      await sendMessage(chatId, "That does not look like an email. Try again (you@gmail.com).");
      return;
    }
    if (!session.userId) {
      await sendMessage(chatId, "Session expired. Send /start.");
      return;
    }
    await prisma.user.update({ where: { id: session.userId }, data: { email } });
    await sendMessage(chatId, `Email saved: <code>${email}</code>\nWe will not ask again for this phone.`);
    // If they were mid-checkout, finish; otherwise continue browsing.
    if (session.cart.length && session.hotelId) {
      await saveSession(chatId, { step: "confirming" });
      await finishCheckout(chatId, { ...session, step: "confirming" });
      return;
    }
    await saveSession(chatId, { step: "browsing_hotels" });
    await showHotels(chatId);
    return;
  }

  await sendMessage(
    chatId,
    "Use the buttons, or try /restaurants, /cart, /checkout, /pay, /status, /cancel.",
  );
}

async function handleCallback(query: TelegramCallbackQuery) {
  const chatId = query.message?.chat.id;
  if (!chatId || !query.data) return;
  const data = query.data;
  // Qty tap needs a custom toast; answer others immediately so Telegram stops the spinner.
  if (!data.startsWith("z:")) await answerCallback(query.id);

  let session = await getSession(chatId);
  if (!(await ensurePhone(chatId, session))) return;
  session = await getSession(chatId);

  if (data === "status") {
    await showStatus(chatId, session);
    return;
  }
  if (data === "cancel") {
    await resetCart(chatId);
    await sendMessage(chatId, "Cart cleared.");
    await showHotels(chatId);
    return;
  }
  if (data === "hotels") {
    await showHotels(chatId);
    return;
  }
  if (data === "menu") {
    await showMenu(chatId, session, session.menuPage);
    return;
  }
  if (data === "cart") {
    await showCart(chatId, session);
    return;
  }
  if (data === "clear") {
    await resetCart(chatId);
    await sendMessage(chatId, "Cart cleared.");
    await showHotels(chatId);
    return;
  }
  if (data === "checkout") {
    if (!session.cart.length) {
      await sendMessage(chatId, "Cart is empty.");
      return;
    }
    await askFulfillment(chatId, session);
    return;
  }
  if (data === "x") {
    await sendMessage(chatId, "Order cancelled. Cart kept — use /checkout when ready.");
    await saveSession(chatId, { step: "browsing_menu" });
    return;
  }
  if (data === "ok") {
    if (!session.userId || !session.cart.length || !session.hotelId) {
      await sendMessage(chatId, "Something is missing. Start again with /restaurants.");
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { email: true } });
    // Only ask if this phone still has no Chapa email (should be rare after signup).
    if (!hasChapaEmail(user?.email)) {
      await askEmail(chatId);
      return;
    }
    await finishCheckout(chatId, session);
    return;
  }
  if (data.startsWith("pay:")) {
    const orderId = data.slice(4);
    if (!session.userId) return;
    try {
      const url = await recreateCheckoutUrl({ customerId: session.userId, orderId });
      await sendMessage(chatId, "Here is your payment link again:", {
        reply_markup: { inline_keyboard: [[{ text: "💳 Pay with Chapa", url }]] },
      });
    } catch (err) {
      await sendMessage(chatId, err instanceof Error ? err.message : "Could not create pay link.");
    }
    return;
  }
  if (data.startsWith("h:")) {
    const hotelId = data.slice(2);
    await saveSession(chatId, { hotelId, cart: [], menuPage: 0, step: "browsing_menu" });
    session = await getSession(chatId);
    await showMenu(chatId, session, 0);
    return;
  }
  if (data.startsWith("pg:")) {
    const page = Number(data.slice(3)) || 0;
    await showMenu(chatId, session, page);
    return;
  }
  if (data.startsWith("a:")) {
    const result = await addItem(session, data.slice(2));
    if (!result.ok) {
      await sendMessage(chatId, result.error);
      return;
    }
    session = { ...session, cart: result.cart };
    await showMenu(chatId, session, session.menuPage, query.message?.message_id);
    return;
  }
  if (data.startsWith("m:")) {
    const result = await removeItem(session, data.slice(2));
    session = { ...session, cart: result.cart };
    await showMenu(chatId, session, session.menuPage, query.message?.message_id);
    return;
  }
  if (data.startsWith("z:")) {
    const qty = qtyInCart(session.cart, data.slice(2));
    await answerCallback(query.id, qty ? `${qty} in cart` : "Not in cart yet — tap +");
    return;
  }
  if (data.startsWith("i:")) {
    const item = await prisma.menuItem.findUnique({
      where: { id: data.slice(2) },
      select: { id: true, name: true, price: true, description: true },
    });
    if (!item) {
      await sendMessage(chatId, "Dish not found.");
      return;
    }
    const qty = qtyInCart(session.cart, item.id);
    await sendMessage(
      chatId,
      `<b>${item.name}</b>\n${etb(item.price)}\n${item.description || ""}\nIn cart: <b>${qty}</b>`.trim(),
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "−", callback_data: `m:${item.id}` },
              { text: String(qty), callback_data: `z:${item.id}` },
              { text: "+", callback_data: `a:${item.id}` },
            ],
            [{ text: "↩ Back to menu", callback_data: "menu" }],
          ],
        },
      },
    );
    return;
  }
  if (data.startsWith("t:")) {
    const raw = data.slice(2);
    const orderType = raw === "pickup" || raw === "dine-in" ? raw : "delivery";
    await saveSession(chatId, { orderType });
    session = { ...session, orderType };
    if (orderType === "delivery") {
      await askAddress(chatId);
    } else {
      await saveSession(chatId, { address: "" });
      await askConfirm(chatId, { ...session, address: "", orderType: "pickup" });
    }
    return;
  }
}

export async function handleTelegramUpdate(update: TelegramUpdate) {
  if (update.callback_query) {
    await handleCallback(update.callback_query);
    return;
  }
  const message = update.message;
  if (!message?.chat?.id) return;
  const chatId = message.chat.id;
  if (message.location) {
    const session = await getSession(chatId);
    if (!session.userId) {
      await sendMessage(chatId, "Share your phone first, then send your location.", {
        reply_markup: phoneKeyboard(),
      });
      return;
    }
    await prisma.user.update({
      where: { id: session.userId },
      data: { lat: message.location.latitude, lng: message.location.longitude },
    });
    await sendMessage(chatId, "Location saved. Showing nearby restaurants.", {
      reply_markup: mainKeyboard(),
    });
    await showHotels(chatId);
    return;
  }
  if (message.contact) {
    await handleContact(chatId, message);
    return;
  }
  if (message.text) {
    await handleText(chatId, message.text, message);
  }
}
