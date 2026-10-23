import { catchRoute, jsonError } from "@/lib/auth";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { verifyChapa, verifyChapaSignature } from "@/lib/payment";
import { findPromoByPaymentRef, markPromoFailed, markPromoPaid } from "@/lib/promoPayment";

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
      const promo = await findPromoByPaymentRef(txRef);
      if (!promo) return jsonError("Promotion not found", 404);
      if (verified.ok) await markPromoPaid(txRef);
      else if (verified.failed) await markPromoFailed(txRef);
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
