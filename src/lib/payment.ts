import { createHmac, timingSafeEqual } from "crypto";

export const PAYMENT_METHODS = ["cash", "telebirr", "cbe", "chapa"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded";

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === "string" && (PAYMENT_METHODS as readonly string[]).includes(value);
}

export function isCash(method: string) {
  return method === "cash";
}

export function isDigital(method: string) {
  return method === "telebirr" || method === "cbe" || method === "chapa";
}

export function chapaConfigured() {
  return Boolean(process.env.CHAPA_SECRET_KEY);
}

export function digitalAvailable() {
  return chapaConfigured();
}

export function allowSimulatedPay() {
  return process.env.NODE_ENV !== "production";
}

export function orderKitchenStatus(method: PaymentMethod): { status: string; paymentStatus: PaymentStatus } {
  if (isCash(method)) return { status: "pending", paymentStatus: "unpaid" };
  return { status: "pending", paymentStatus: "pending" };
}

export function canCookOrder(order: { status: string; paymentMethod: string; paymentStatus: string }) {
  const status = order.status === "pending_payment" ? "pending" : order.status;
  if (status === "cancelled") return false;
  if (isCash(order.paymentMethod)) return order.paymentStatus === "unpaid" || order.paymentStatus === "paid";
  return order.paymentStatus === "paid";
}

export function canClaimOrder(order: {
  status: string;
  riderId: string | null;
  type?: string;
  paymentMethod: string;
  paymentStatus: string;
}) {
  if ((order.type && order.type !== "delivery") || order.status !== "ready" || order.riderId) return false;
  if (isCash(order.paymentMethod)) return order.paymentStatus === "unpaid" || order.paymentStatus === "paid";
  return order.paymentStatus === "paid";
}

export function chapaPaymentOptions(method: PaymentMethod) {
  // Chapa checkout hosts Telebirr, CBE Birr, and cards — do not restrict when using chapa.
  if (method === "telebirr") return "telebirr";
  if (method === "cbe") return "cbe";
  return undefined;
}

export function verifyChapaSignature(rawBody: string, signature: string | null) {
  const secret = process.env.CHAPA_WEBHOOK_SECRET || process.env.CHAPA_SECRET_KEY || "";
  if (!secret || !signature) return false;
  const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
  const left = Buffer.from(digest);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function initializeChapa(input: {
  amount: number;
  email: string;
  firstName: string;
  phone?: string;
  txRef: string;
  returnUrl: string;
  callbackUrl: string;
  paymentOptions?: string;
}) {
  const key = process.env.CHAPA_SECRET_KEY?.trim();
  if (!key) throw Object.assign(new Error("payment.unavailable"), { status: 400 });
  const response = await fetch("https://api.chapa.co/v1/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amount.toFixed(2),
      currency: "ETB",
      email: input.email,
      first_name: input.firstName,
      ...(input.phone ? { phone_number: input.phone } : {}),
      tx_ref: input.txRef,
      callback_url: input.callbackUrl,
      return_url: input.returnUrl,
      ...(input.paymentOptions ? { payment_options: input.paymentOptions } : {}),
      customization: { title: "Lux", description: "Order payment" },
    }),
  });
  const json = (await response.json().catch(() => ({}))) as {
    status?: string;
    message?: string | string[];
    data?: { checkout_url?: string };
  };
  if (!response.ok || json.status !== "success" || !json.data?.checkout_url) {
    const detail = Array.isArray(json.message) ? json.message.join(", ") : json.message;
    console.error("Chapa initialize failed", response.status, json);
    throw Object.assign(new Error(detail || "payment.chapaFailed"), { status: 502 });
  }
  return json.data.checkout_url;
}

export async function verifyChapa(txRef: string) {
  const key = process.env.CHAPA_SECRET_KEY?.trim();
  if (!key) return { ok: false as const, failed: false as const, status: "unconfigured" };
  const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const json = (await response.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: { status?: string; tx_ref?: string };
  };
  const status = String(json.data?.status || "").toLowerCase().trim();
  const ok =
    json.status === "success" &&
    (status === "success" || status === "successful" || status === "paid" || status === "completed");
  const failed =
    status.includes("fail") ||
    status.includes("cancel") ||
    status === "expired" ||
    status === "timeout";
  return { ok, failed: ok ? false : failed, status: status || json.message || "unknown" };
}

/** Poll Chapa a few times — test/live settlement can lag right after redirect. */
export async function verifyChapaWithRetry(txRef: string, attempts = 4, delayMs = 1200) {
  let last = await verifyChapa(txRef);
  for (let i = 1; i < attempts; i++) {
    if (last.ok || last.failed) return last;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    last = await verifyChapa(txRef);
  }
  return last;
}

export function appOrigin(request: Request) {
  return process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
}
