import { telegramToken } from "@/lib/telegram/config";

const API = "https://api.telegram.org";

export type TelegramUser = {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
};

export type TelegramChat = { id: number; type: string };

export type TelegramContact = {
  phone_number: string;
  first_name?: string;
  last_name?: string;
  user_id?: number;
};

export type TelegramMessage = {
  message_id: number;
  chat: TelegramChat;
  from?: TelegramUser;
  text?: string;
  contact?: TelegramContact;
  location?: { latitude: number; longitude: number };
};

export type TelegramCallbackQuery = {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
};

export type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

type InlineButton =
  | { text: string; callback_data: string }
  | { text: string; url: string };
type ReplyKeyboard = {
  keyboard: { text: string; request_contact?: boolean; request_location?: boolean }[][];
  resize_keyboard?: boolean;
  one_time_keyboard?: boolean;
};

async function callTelegram<T>(method: string, body: Record<string, unknown>): Promise<T> {
  const token = telegramToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!data.ok) throw new Error(data.description || `Telegram ${method} failed`);
  return data.result as T;
}

export async function sendMessage(
  chatId: number | string,
  text: string,
  extra?: {
    reply_markup?: { inline_keyboard: InlineButton[][] } | ReplyKeyboard | { remove_keyboard: true };
    parse_mode?: "HTML";
  },
) {
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: extra?.parse_mode ?? "HTML",
    reply_markup: extra?.reply_markup,
  });
}

export async function answerCallback(callbackQueryId: string, text?: string) {
  return callTelegram("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text || undefined,
  });
}

export async function editMessage(
  chatId: number | string,
  messageId: number,
  text: string,
  extra?: {
    reply_markup?: { inline_keyboard: InlineButton[][] };
    parse_mode?: "HTML";
  },
) {
  return callTelegram("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: extra?.parse_mode ?? "HTML",
    reply_markup: extra?.reply_markup,
  });
}

export async function getUpdates(offset?: number, timeout = 25) {
  return callTelegram<TelegramUpdate[]>("getUpdates", {
    offset,
    timeout,
    allowed_updates: ["message", "callback_query"],
  });
}

export async function setWebhook(url: string, secret: string) {
  return callTelegram("setWebhook", {
    url,
    secret_token: secret || undefined,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
}

export async function deleteWebhook() {
  return callTelegram("deleteWebhook", { drop_pending_updates: false });
}

export function phoneKeyboard(): ReplyKeyboard {
  return {
    keyboard: [[{ text: "Share my phone", request_contact: true }]],
    resize_keyboard: true,
    one_time_keyboard: true,
  };
}

export function mainKeyboard(): ReplyKeyboard {
  return {
    keyboard: [
      [{ text: "Restaurants" }, { text: "Cart" }],
      [{ text: "Checkout" }, { text: "Pay" }, { text: "Status" }],
      [{ text: "Cancel" }, { text: "Share location", request_location: true }],
    ],
    resize_keyboard: true,
  };
}

export function removeKeyboard() {
  return { remove_keyboard: true as const };
}

export function chunkButtons(buttons: InlineButton[], perRow = 1): InlineButton[][] {
  const rows: InlineButton[][] = [];
  for (let i = 0; i < buttons.length; i += perRow) {
    rows.push(buttons.slice(i, i + perRow));
  }
  return rows;
}
