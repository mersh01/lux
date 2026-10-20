import { randomUUID } from "crypto";
import type { OrderSource } from "@/lib/orderChannels";

/**
 * Chapa return destination depends on where the order was placed:
 * - bot  → Telegram
 * - app  → Flutter deep link
 * - web / qr → customer web orders page
 */

export type PayReturnChannel = "web" | "app" | "bot";

export function paymentRefForSource(source: OrderSource | string): string {
  const id = randomUUID();
  if (source === "app") return `lux-app-${id}`;
  if (source === "bot") return `lux-tg-${id}`;
  if (source === "qr") return `lux-qr-${id}`;
  return `lux-web-${id}`;
}

/** Infer channel from tx_ref prefix (including legacy `lux-` → web). */
export function channelFromPaymentRef(ref: string | null | undefined): PayReturnChannel | null {
  if (!ref) return null;
  if (ref.startsWith("lux-tg-")) return "bot";
  if (ref.startsWith("lux-app-")) return "app";
  if (ref.startsWith("lux-qr-") || ref.startsWith("lux-web-") || ref.startsWith("lux-")) return "web";
  return null;
}

export function channelFromOrderSource(source: string | null | undefined): PayReturnChannel {
  if (source === "bot") return "bot";
  if (source === "app") return "app";
  return "web"; // web + qr + unknown
}

export function chapaReturnPath(channel: PayReturnChannel, paymentRef: string): string {
  const pay = encodeURIComponent(paymentRef);
  if (channel === "bot") return `/api/payments/return/telegram?pay=${pay}`;
  if (channel === "app") return `/api/payments/return/app?pay=${pay}`;
  return `/api/payments/return?pay=${pay}&src=web`;
}

export function chapaReturnUrl(origin: string, channel: PayReturnChannel, paymentRef: string): string {
  return `${origin.replace(/\/$/, "")}${chapaReturnPath(channel, paymentRef)}`;
}
