import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import { digitalAvailable, verifyChapaWithRetry } from "@/lib/payment";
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

    if (!digitalAvailable()) {
      return jsonError("payment.unavailable", 400);
    }

    const verified = await verifyChapaWithRetry(txRef);
    if (verified.ok) {
      const paid = await fulfillPaidOrders(txRef);
      return Response.json({ paid: true, status: "paid", orders: paid.map(orderDto) });
    }
    if (verified.failed) {
      await markDigitalPaymentFailed(txRef);
      return Response.json({ paid: false, status: "failed", orders: [] });
    }
    return Response.json({ paid: false, status: verified.status || "pending", orders: [] });
  } catch (error) {
    return catchRoute(error);
  }
}
