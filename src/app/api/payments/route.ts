import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { fulfillPaidOrders, markDigitalPaymentFailed } from "@/lib/fulfillPayment";
import {
  allowSimulatedPay,
  appOrigin,
  chapaPaymentOptions,
  digitalAvailable,
  initializeChapa,
  isPaymentMethod,
  verifyChapaWithRetry,
} from "@/lib/payment";
import { prisma } from "@/lib/prisma";
import { orderDto, orderInclude } from "@/lib/serializers";
import { canRetryDigitalPay, recordOrderEvents } from "@/lib/orderWorkflow";

export async function GET() {
  return Response.json({
    methods: ["chapa"] as const,
    digitalLive: digitalAvailable(),
    simulate: allowSimulatedPay() && !digitalAvailable(),
  });
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as { orderIds?: string[]; simulate?: boolean };
    const ids = [...new Set((body.orderIds ?? []).filter(Boolean))];
    if (ids.length === 0) return jsonError("orderIds are required", 400);
    const orders = await prisma.order.findMany({
      where: { id: { in: ids }, customerId: session.id },
      include: orderInclude,
    });
    if (orders.length !== ids.length) return jsonError("Order not found", 404);
    if (orders.some((order) => !canRetryDigitalPay(order))) {
      return jsonError("This order is not awaiting payment", 400);
    }
    const paymentRef = orders[0].paymentRef;
    if (!paymentRef || orders.some((order) => order.paymentRef !== paymentRef)) {
      return jsonError("This order is not awaiting payment", 400);
    }
    const failedIds = orders.filter((order) => order.paymentStatus === "failed").map((order) => order.id);
    if (failedIds.length) {
      await prisma.order.updateMany({
        where: { id: { in: failedIds } },
        data: { paymentStatus: "pending" },
      });
      await recordOrderEvents(failedIds, {
        event: "payment_pending",
        fromStatus: "failed",
        toStatus: "pending",
        actorId: session.id,
        actorRole: "customer",
      });
    }
    if (body.simulate || (!digitalAvailable() && allowSimulatedPay())) {
      if (!allowSimulatedPay()) return jsonError("payment.unavailable", 400);
      const paid = await fulfillPaidOrders(paymentRef);
      return Response.json({ orders: paid.map(orderDto), paid: true });
    }
    if (!digitalAvailable()) return jsonError("payment.unavailable", 400);
    const already = await verifyChapaWithRetry(paymentRef);
    if (already.ok) {
      const paid = await fulfillPaidOrders(paymentRef);
      return Response.json({ orders: paid.map(orderDto), paid: true });
    }
    if (already.failed) {
      await markDigitalPaymentFailed(paymentRef);
      return jsonError("pay.failed", 400);
    }
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) return jsonError("Please sign in", 401);
    const method = isPaymentMethod(orders[0].paymentMethod) ? orders[0].paymentMethod : "chapa";
    const checkoutUrl = await initializeChapa({
      amount: orders.reduce((sum, order) => sum + order.total, 0),
      email: user.email,
      firstName: user.name.split(" ")[0] || "Guest",
      txRef: paymentRef,
      returnUrl: paymentRef.startsWith("lux-app-")
        ? `${appOrigin(request)}/api/payments/return/app?pay=${encodeURIComponent(paymentRef)}`
        : paymentRef.startsWith("lux-tg-")
          ? `${appOrigin(request)}/api/payments/return/telegram?pay=${encodeURIComponent(paymentRef)}`
          : `${appOrigin(request)}/api/payments/return?pay=${encodeURIComponent(paymentRef)}`,
      callbackUrl: `${appOrigin(request)}/api/payments/webhook`,
      paymentOptions: chapaPaymentOptions(method),
    });
    return Response.json({ checkoutUrl, orders: orders.map(orderDto) });
  } catch (error) {
    return catchRoute(error);
  }
}
