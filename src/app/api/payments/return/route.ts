import { NextResponse } from "next/server";
import { appReturnHtml } from "@/lib/appReturn";
import {
  channelFromOrderSource,
  channelFromPaymentRef,
  type PayReturnChannel,
} from "@/lib/chapaReturn";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { appOrigin, verifyChapaWithRetry } from "@/lib/payment";
import { prisma } from "@/lib/prisma";
import { telegramReturnHtml } from "@/lib/telegram/botLink";

async function resolveReturnChannel(
  txRef: string | null,
  srcHint: string | null,
): Promise<PayReturnChannel> {
  if (srcHint === "telegram" || srcHint === "bot") return "bot";
  if (srcHint === "app") return "app";
  if (srcHint === "web" || srcHint === "qr") return "web";

  const fromRef = channelFromPaymentRef(txRef);
  if (fromRef) return fromRef;

  if (txRef) {
    const order = await prisma.order.findFirst({
      where: { paymentRef: txRef },
      select: { source: true },
      orderBy: { createdAt: "desc" },
    });
    if (order?.source) return channelFromOrderSource(order.source);
  }

  return "web";
}

/**
 * Shared Chapa return entry.
 * Destination depends on order channel: bot → Telegram, app → Lux app, web/QR → website.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const txRef = searchParams.get("tx_ref") || searchParams.get("trx_ref") || searchParams.get("pay");
  const origin = appOrigin(request);
  if (!txRef) {
    return NextResponse.redirect(`${origin}/customer/orders`);
  }

  // Promotion payments return to the hotel owner dashboard
  if (txRef.startsWith("promo-")) {
    const promoId = txRef.split("-")[1];
    const verified = await verifyChapaWithRetry(txRef);
    if (promoId && verified.ok) {
      await prisma.promotion.updateMany({
        where: { id: promoId },
        data: { paymentStatus: "paid", active: true, paymentRef: txRef },
      });
    } else if (promoId && verified.failed) {
      await prisma.promotion.updateMany({
        where: { id: promoId },
        data: { paymentStatus: "failed", paymentRef: txRef },
      });
    }
    return NextResponse.redirect(
      `${origin}/hotel/promotions?paid=${encodeURIComponent(promoId || "")}`,
    );
  }

  const channel = await resolveReturnChannel(txRef, searchParams.get("src"));

  const verified = await verifyChapaWithRetry(txRef);
  let result: "paid" | "failed" | "pending" = "pending";
  if (verified.ok) {
    await fulfillPaidOrders(txRef);
    result = "paid";
  } else if (verified.failed) {
    await markDigitalPaymentFailed(txRef);
    result = "failed";
  }

  if (channel === "bot") {
    return new NextResponse(telegramReturnHtml(result), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (channel === "app") {
    return new NextResponse(appReturnHtml(result), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  return NextResponse.redirect(
    `${origin}/customer/orders?pay=${encodeURIComponent(txRef)}&payment=${result}`,
  );
}
