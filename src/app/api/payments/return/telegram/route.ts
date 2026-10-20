import { NextResponse } from "next/server";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { verifyChapaWithRetry } from "@/lib/payment";
import { telegramReturnHtml } from "@/lib/telegram/botLink";

/**
 * Chapa return URL for Telegram bot checkouts.
 * Always sends the user back to the bot (never the web customer orders page).
 * Path-based so Chapa rewriting query params cannot drop a src=telegram flag.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const txRef = searchParams.get("tx_ref") || searchParams.get("trx_ref") || searchParams.get("pay");

  let result: "paid" | "failed" | "pending" = "pending";
  if (txRef) {
    const verified = await verifyChapaWithRetry(txRef);
    if (verified.ok) {
      await fulfillPaidOrders(txRef);
      result = "paid";
    } else if (verified.failed) {
      await markDigitalPaymentFailed(txRef);
      result = "failed";
    }
  }

  return new NextResponse(telegramReturnHtml(result), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
