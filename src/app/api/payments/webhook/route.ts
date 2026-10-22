import { catchRoute, jsonError } from "@/lib/auth";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { verifyChapa, verifyChapaSignature } from "@/lib/payment";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    const signature = request.headers.get("chapa-signature") || request.headers.get("x-chapa-signature");
    if (process.env.CHAPA_WEBHOOK_SECRET && !verifyChapaSignature(raw, signature)) {
      return jsonError("Invalid signature", 401);
    }
    const body = JSON.parse(raw || "{}") as { tx_ref?: string; trx_ref?: string; status?: string };
    const txRef = body.tx_ref || body.trx_ref;
    if (!txRef) return jsonError("tx_ref is required", 400);
    const verified = await verifyChapa(txRef);

    // Handle promotion payments (promo-{id} or promo-{id}-{suffix} for retries)
    if (txRef.startsWith("promo-")) {
      const parts = txRef.split("-");
      const promoId = parts[1];
      if (!promoId) return jsonError("Invalid promo payment ref", 400);
      const promo = await prisma.promotion.findUnique({ where: { id: promoId } });
      if (!promo) return jsonError("Promotion not found", 404);
      if (verified.ok) {
        await prisma.promotion.update({
          where: { id: promoId },
          data: { paymentStatus: "paid", active: true, paymentRef: txRef },
        });
      } else if (verified.failed) {
        await prisma.promotion.update({
          where: { id: promoId },
          data: { paymentStatus: "failed", paymentRef: txRef },
        });
      }
      return Response.json({ ok: verified.ok });
    }

    // Handle order payments
    if (!verified.ok) {
      if (verified.failed) await markDigitalPaymentFailed(txRef);
      return Response.json({ ok: false });
    }
    await fulfillPaidOrders(txRef);
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
