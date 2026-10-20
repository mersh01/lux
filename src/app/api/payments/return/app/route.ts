import { NextResponse } from "next/server";
import { appReturnHtml } from "@/lib/appReturn";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { verifyChapaWithRetry } from "@/lib/payment";

/**
 * Chapa return URL for Flutter app checkouts.
 * Verifies payment, then deep-links back into the Lux Android app.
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

  return new NextResponse(appReturnHtml(result), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
