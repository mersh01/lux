import { catchRoute, jsonError } from "@/lib/auth";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { verifyChapa, verifyChapaSignature } from "@/lib/payment";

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
