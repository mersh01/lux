import { prisma } from "./prisma";
import { hotelAudience, notifyUsers } from "./notify";
import { canonicalOrderStatus, recordOrderEvents } from "./orderWorkflow";
import { notifyHotelNewOrder } from "./sse";
import { notifyTelegramOrderPaid } from "./telegram/notify";

export async function fulfillPaidOrders(paymentRef: string) {
  const pending = await prisma.order.findMany({
    where: {
      paymentRef,
      paymentStatus: { in: ["pending", "failed"] },
    },
    include: { hotel: { select: { name: true } } },
  });
  if (pending.length === 0) {
    return prisma.order.findMany({
      where: { paymentRef },
      include: {
        items: true,
        customer: { select: { name: true } },
        rider: { select: { name: true } },
        hotel: { select: { name: true, nameAm: true, nameOm: true, lat: true, lng: true, address: true } },
      },
    });
  }
  const paidAt = new Date();
  const customerIds = new Set<string>();
  for (const order of pending) {
    const status = order.status === "pending_payment" ? "pending" : order.status;
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: "paid", paidAt, status },
    });
    customerIds.add(order.customerId);
  }
  // Payment confirmed — cart can safely clear for those customers.
  if (customerIds.size) {
    await prisma.cartItem.deleteMany({
      where: { userId: { in: [...customerIds] } },
    });
  }
  await recordOrderEvents(
    pending.map((order) => order.id),
    {
      event: "payment_paid",
      fromStatus: pending[0]?.paymentStatus ?? "pending",
      toStatus: "paid",
      actorRole: "payment",
      note: paymentRef,
    },
  );
  for (const order of pending) {
    if (canonicalOrderStatus(order.status) !== "pending" && order.status !== "pending_payment") continue;
    await notifyUsers(await hotelAudience(order.hotelId), {
      key: "notify.orderCreated",
      params: { number: order.number, name: order.hotel?.name ?? "" },
      href: "/hotel/orders",
      kind: "order",
    });
    notifyHotelNewOrder(order.hotelId, {
      id: order.id,
      number: order.number,
      type: order.type,
    });
    await notifyTelegramOrderPaid({
      id: order.id,
      number: order.number,
      total: order.total,
      customerId: order.customerId,
      hotelId: order.hotelId,
    });
  }
  return prisma.order.findMany({
    where: { paymentRef },
    include: {
      items: true,
      customer: { select: { name: true } },
      rider: { select: { name: true } },
      hotel: { select: { name: true, nameAm: true, nameOm: true, lat: true, lng: true, address: true } },
    },
  });
}

export async function markDigitalPaymentFailed(paymentRef: string) {
  const pending = await prisma.order.findMany({
    where: {
      paymentRef,
      paymentStatus: "pending",
      status: { in: ["pending", "pending_payment"] },
    },
    select: { id: true },
  });
  if (pending.length === 0) return;
  await prisma.order.updateMany({
    where: { id: { in: pending.map((order) => order.id) } },
    data: { paymentStatus: "failed" },
  });
  await recordOrderEvents(
    pending.map((order) => order.id),
    { event: "payment_failed", fromStatus: "pending", toStatus: "failed", actorRole: "payment", note: paymentRef },
  );
}
