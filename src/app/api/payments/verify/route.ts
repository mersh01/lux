import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { allowSimulatedPay, digitalAvailable, verifyChapa } from "@/lib/payment";
import { prisma } from "@/lib/prisma";
import { orderDto } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as { txRef?: string; paymentRef?: string };
    const txRef = body.txRef || body.paymentRef;
    if (!txRef) return jsonError("txRef is required", 400);
    const owned = await prisma.order.count({ where: { paymentRef: txRef, customerId: session.id } });
    if (!owned) return jsonError("Order not found", 404);
    if (digitalAvailable()) {
      const verified = await verifyChapa(txRef);
      if (!verified.ok) {
        if (verified.failed) await markDigitalPaymentFailed(txRef);
        return Response.json({ paid: false, orders: [] });
      }
    } else if (!allowSimulatedPay()) {
      return jsonError("payment.unavailable", 400);
    }
    const paid = await fulfillPaidOrders(txRef);
    return Response.json({ paid: true, orders: paid.map(orderDto) });
  } catch (error) {
    return catchRoute(error);
  }
}
