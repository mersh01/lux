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
import { findPromoByPaymentRef, markPromoFailed, markPromoPaid } from "@/lib/promoPayment";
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

  // Promotion payments: verify without a session (Chapa return often drops cookies),
  // then send the owner to the promotions page.
  if (txRef.startsWith("promo-")) {
    const verified = await verifyChapaWithRetry(txRef);
    let promoId = (await findPromoByPaymentRef(txRef))?.id || "";
    if (verified.ok) {
      const paid = await markPromoPaid(txRef);
      promoId = paid?.id || promoId;
    } else if (verified.failed) {
      const failed = await markPromoFailed(txRef);
      promoId = failed?.id || promoId;
    }
    return NextResponse.redirect(
      `${origin}/hotel/promotions?paid=${encodeURIComponent(promoId)}`,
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

  const qrOrder = await prisma.order.findFirst({
    where: { paymentRef: txRef, source: "qr", tableCode: { not: "" } },
    select: { tableCode: true },
    orderBy: { createdAt: "desc" },
  });
  if (qrOrder?.tableCode) {
    return NextResponse.redirect(
      `${origin}/q/${encodeURIComponent(qrOrder.tableCode)}/menu?payment=${result}`,
    );
  }

  return NextResponse.redirect(
    `${origin}/customer/orders?pay=${encodeURIComponent(txRef)}&payment=${result}`,
  );
}
