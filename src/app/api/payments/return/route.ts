import { NextResponse } from "next/server";
import { appReturnHtml } from "@/lib/appReturn";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { appOrigin, verifyChapaWithRetry } from "@/lib/payment";
import { telegramReturnHtml } from "@/lib/telegram/botLink";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const txRef = searchParams.get("tx_ref") || searchParams.get("trx_ref") || searchParams.get("pay");
  const fromTelegram =
    searchParams.get("src") === "telegram" || Boolean(txRef?.startsWith("lux-tg-"));
  const fromApp = searchParams.get("src") === "app" || Boolean(txRef?.startsWith("lux-app-"));
  const origin = appOrigin(request);
  if (!txRef) {
    return NextResponse.redirect(`${origin}/customer/orders`);
  }

  const verified = await verifyChapaWithRetry(txRef);
  let result: "paid" | "failed" | "pending" = "pending";
  if (verified.ok) {
    await fulfillPaidOrders(txRef);
    result = "paid";
  } else if (verified.failed) {
    await markDigitalPaymentFailed(txRef);
    result = "failed";
  }

  // Bot checkouts always bounce back to Telegram (never /customer/orders).
  if (fromTelegram) {
    return new NextResponse(telegramReturnHtml(result), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  // Flutter app checkouts bounce back into the native app.
  if (fromApp) {
    return new NextResponse(appReturnHtml(result), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  return NextResponse.redirect(
    `${origin}/customer/orders?pay=${encodeURIComponent(txRef)}&payment=${result}`,
  );
}
