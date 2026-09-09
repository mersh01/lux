import { prisma } from "./prisma";
import { isCash, isDigital } from "./payment";
import { hasPerm, type AccessActor } from "./permissions";
import { normalizeStaffRole } from "./staffRole";
import type { OrderStatus, PaymentStatus, Role } from "./types";

export const ORDER_LIFECYCLE: OrderStatus[] = ["pending", "preparing", "ready", "delivering", "completed"];
export const ORDER_TERMINAL = "cancelled" as const;
export const PAYMENT_LIFECYCLE: PaymentStatus[] = ["unpaid", "pending", "paid", "failed", "refunded"];

export type WorkflowActor = AccessActor & {
  id: string;
  role: Role;
  assignedHotelId?: string | null;
};

export type WorkflowOrder = {
  id?: string;
  customerId: string;
  riderId: string | null;
  status: string;
  type: string;
  paymentMethod: string;
  paymentStatus: string;
};

type EventInput = {
  orderId: string;
  event: string;
  fromStatus?: string;
  toStatus?: string;
  actorId?: string;
  actorRole?: string;
  note?: string;
};

export function canonicalOrderStatus(status: string): OrderStatus | typeof ORDER_TERMINAL | string {
  if (status === "pending_payment") return "pending";
  return status;
}

export function isOpenOrderStatus(status: string) {
  const value = canonicalOrderStatus(status);
  return value !== "completed" && value !== "cancelled";
}

export function countsTowardRevenue(order: { status: string; paymentStatus: string }) {
  if (canonicalOrderStatus(order.status) === "cancelled") return false;
  return order.paymentStatus !== "pending" && order.paymentStatus !== "failed";
}

export function paymentAllowsKitchen(order: Pick<WorkflowOrder, "paymentMethod" | "paymentStatus" | "status">) {
  if (canonicalOrderStatus(order.status) === "cancelled") return false;
  if (isCash(order.paymentMethod)) {
    return order.paymentStatus === "unpaid" || order.paymentStatus === "paid";
  }
  return order.paymentStatus === "paid";
}

export function canStartPreparation(order: WorkflowOrder) {
  return canonicalOrderStatus(order.status) === "pending" && paymentAllowsKitchen(order);
}

export function canRetryDigitalPay(order: Pick<WorkflowOrder, "status" | "paymentMethod" | "paymentStatus">) {
  const status = canonicalOrderStatus(order.status);
  if (status !== "pending") return false;
  if (!isDigital(order.paymentMethod)) return false;
  if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") return false;
  return order.paymentStatus === "pending" || order.paymentStatus === "failed";
}

export function awaitingDigitalPayment(order: Pick<WorkflowOrder, "status" | "paymentMethod" | "paymentStatus">) {
  return canRetryDigitalPay(order);
}

export function allowedTargets(type: string, from: string): string[] {
  const status = canonicalOrderStatus(from);
  if (status === "pending") return ["preparing", "cancelled"];
  if (status === "preparing") return ["ready", "cancelled"];
  if (status === "ready") return type === "delivery" ? ["delivering"] : ["completed"];
  if (status === "delivering") return ["completed"];
  return [];
}

export function canTransitionOrder(type: string, from: string, to: string) {
  return allowedTargets(type, from).includes(to);
}

export function hotelAdvanceTarget(order: WorkflowOrder): OrderStatus | null {
  const status = canonicalOrderStatus(order.status);
  if (status === "pending") return canStartPreparation(order) ? "preparing" : null;
  if (status === "preparing") return "ready";
  if (status === "ready" && (order.type === "pickup" || order.type === "dine-in")) return "completed";
  return null;
}

export function timestampForStatus(to: string): Record<string, Date> {
  const now = new Date();
  if (to === "preparing") return { preparingAt: now };
  if (to === "ready") return { readyAt: now };
  if (to === "delivering") return { deliveringAt: now };
  if (to === "completed") return { completedAt: now };
  if (to === "cancelled") return { cancelledAt: now };
  return {};
}

export function actorLabel(actor: WorkflowActor) {
  if (actor.role === "hotel_staff") {
    return actor.staffRole ? `hotel_staff:${normalizeStaffRole(actor.staffRole)}` : "hotel_staff";
  }
  return actor.role;
}

function hotelKitchen(actor: WorkflowActor) {
  return actor.role === "admin" || actor.role === "hotel_owner" || hasPerm(actor, "kitchen", "update");
}

function hotelFrontOfHouse(actor: WorkflowActor) {
  return actor.role === "admin" || actor.role === "hotel_owner" || hasPerm(actor, "orders", "update");
}

function hotelManager(actor: WorkflowActor) {
  return actor.role === "admin" || actor.role === "hotel_owner" || normalizeStaffRole(actor.staffRole) === "manager";
}

export function canActorTransition(actor: WorkflowActor, order: WorkflowOrder, to: string) {
  const from = canonicalOrderStatus(order.status);
  if (!canTransitionOrder(order.type, from, to)) return false;

  if (from === "pending" && to === "preparing") {
    return canStartPreparation(order) && hotelKitchen(actor);
  }
  if (from === "preparing" && to === "ready") {
    return hotelKitchen(actor);
  }
  if (from === "ready" && to === "delivering") {
    return actor.role === "delivery";
  }
  if (from === "delivering" && to === "completed") {
    if (actor.role === "admin") return true;
    return actor.role === "delivery" && order.riderId === actor.id;
  }
  if (from === "ready" && to === "completed") {
    if (order.type === "delivery") return false;
    if (actor.role === "admin" || actor.role === "hotel_owner") return true;
    if (actor.role !== "hotel_staff") return false;
    if (hasPerm(actor, "orders", "update")) return true;
    return order.type === "dine-in" && hasPerm(actor, "kitchen", "update");
  }
  if (to === "cancelled") return canCancelOrder(actor, order);
  return false;
}

export function canCancelOrder(actor: WorkflowActor, order: WorkflowOrder) {
  const status = canonicalOrderStatus(order.status);
  if (status !== "pending" && status !== "preparing") return false;
  if (actor.role === "customer") return order.customerId === actor.id && status === "pending";
  if (hotelManager(actor)) return true;
  return false;
}

export function canCollectCash(actor: WorkflowActor, order: WorkflowOrder) {
  if (!isCash(order.paymentMethod) || order.paymentStatus !== "unpaid") return false;
  if (canonicalOrderStatus(order.status) === "cancelled") return false;
  if (actor.role === "admin") return true;
  if (order.type === "delivery") {
    return actor.role === "delivery" && order.riderId === actor.id;
  }
  return hotelFrontOfHouse(actor);
}

export function shouldMarkCashPaidOnComplete(actor: WorkflowActor, order: WorkflowOrder) {
  return canCollectCash(actor, order);
}

export function canRefundPayment(actor: WorkflowActor, order: Pick<WorkflowOrder, "paymentStatus">) {
  return actor.role === "admin" && order.paymentStatus === "paid";
}

export async function recordOrderEvent(input: EventInput) {
  await prisma.orderEvent.create({
    data: {
      orderId: input.orderId,
      event: input.event,
      fromStatus: input.fromStatus ?? "",
      toStatus: input.toStatus ?? "",
      actorId: input.actorId ?? "",
      actorRole: input.actorRole ?? "",
      note: input.note ?? "",
    },
  });
}

export async function recordOrderEvents(orderIds: string[], input: Omit<EventInput, "orderId">) {
  await prisma.orderEvent.createMany({
    data: orderIds.map((orderId) => ({
      orderId,
      event: input.event,
      fromStatus: input.fromStatus ?? "",
      toStatus: input.toStatus ?? "",
      actorId: input.actorId ?? "",
      actorRole: input.actorRole ?? "",
      note: input.note ?? "",
    })),
  });
}
