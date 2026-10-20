import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { orderDto, orderInclude } from "@/lib/serializers";
import { getSettings, platformDeliveryFee } from "@/lib/settings";
import { notifyHotelNewOrder } from "@/lib/sse";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["admin", "operator"]);
    const { id } = await ctx.params;

    const callOrder = await prisma.callOrder.findUnique({
      where: { id },
      include: {
        operator: { select: { name: true } },
        order: { select: { number: true, status: true, total: true, items: true } },
      },
    });

    if (!callOrder) return Response.json({ error: "Call order not found" }, { status: 404 });

    if (session.role === "operator" && callOrder.operatorId !== session.id) {
      return jsonError("Not allowed to access this call order", 403);
    }

    return Response.json({
      id: callOrder.id,
      callerPhone: callOrder.callerPhone,
      callerName: callOrder.callerName,
      operatorId: callOrder.operatorId,
      operatorName: callOrder.operator.name,
      orderId: callOrder.orderId,
      status: callOrder.status,
      notes: callOrder.notes,
      deliveryAddress: callOrder.deliveryAddress,
      deliveryLat: callOrder.deliveryLat,
      deliveryLng: callOrder.deliveryLng,
      createdAt: callOrder.createdAt.toISOString(),
      updatedAt: callOrder.updatedAt.toISOString(),
      orderNumber: callOrder.order?.number,
      orderStatus: callOrder.order?.status,
      orderItems: callOrder.order?.items,
    });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["admin", "operator"]);
    const { id } = await ctx.params;
    const body = (await request.json()) as {
      callerPhone?: string;
      callerName?: string;
      notes?: string;
      deliveryAddress?: string;
      deliveryLat?: number;
      deliveryLng?: number;
      status?: string;
      // For submitting as a real order:
      hotelId?: string;
      items?: { menuItemId: string; quantity: number }[];
      paymentMethod?: string;
    };

    const callOrder = await prisma.callOrder.findUnique({ where: { id } });
    if (!callOrder) return Response.json({ error: "Call order not found" }, { status: 404 });

    if (session.role === "operator" && callOrder.operatorId !== session.id) {
      return jsonError("Not allowed to access this call order", 403);
    }

    // Only draft can be updated
    if (callOrder.status !== "draft" && body.status !== "cancelled") {
      return Response.json({ error: "Only draft call orders can be updated" }, { status: 400 });
    }

    // Cancel
    if (body.status === "cancelled") {
      const updated = await prisma.callOrder.update({
        where: { id },
        data: { status: "cancelled" },
      });
      return Response.json({ id: updated.id, status: updated.status });
    }

    // Submit — create a real order
    if (body.status === "submitted") {
      if (!body.hotelId || !body.items?.length) {
        return Response.json({ error: "hotelId and items are required to submit" }, { status: 400 });
      }

      // Verify hotel exists
      const hotel = await prisma.hotel.findUnique({
        where: { id: body.hotelId },
        select: { id: true, comingSoon: true, deliveryMode: true },
      });
      if (!hotel) return Response.json({ error: "Restaurant not found" }, { status: 404 });
      if (hotel.comingSoon) return Response.json({ error: "Restaurant not available yet" }, { status: 400 });

      // Load menu items
      const menuItems = await prisma.menuItem.findMany({
        where: { id: { in: body.items.map((i) => i.menuItemId) }, hotelId: body.hotelId },
        select: { id: true, name: true, nameAm: true, nameOm: true, price: true },
      });

      if (menuItems.length === 0) {
        return Response.json({ error: "No valid menu items found" }, { status: 400 });
      }

      const itemMap = new Map(menuItems.map((mi) => [mi.id, mi]));
      const orderItems = body.items
        .filter((i) => itemMap.has(i.menuItemId))
        .map((i) => {
          const mi = itemMap.get(i.menuItemId)!;
          return {
            menuItemId: mi.id,
            name: mi.name,
            nameAm: mi.nameAm,
            nameOm: mi.nameOm,
            quantity: Math.max(1, Math.floor(i.quantity)),
            price: mi.price,
          };
        });

      const itemsTotal = orderItems.reduce((sum, line) => sum + line.price * line.quantity, 0);
      const address = body.deliveryAddress || callOrder.deliveryAddress;
      const orderType = address ? "delivery" : "pickup";
      const settings = await getSettings();
      const deliveryFee = platformDeliveryFee(itemsTotal, orderType, hotel.deliveryMode, settings);
      const total = itemsTotal + deliveryFee;
      const { hash } = await import("bcryptjs");

      const { order, updatedCallOrder } = await prisma.$transaction(async (tx) => {
        // Find or create a guest customer for phone orders
        let customerId: string;
        const existingCustomer = await tx.user.findFirst({
          where: { phone: callOrder.callerPhone, role: "customer" },
          select: { id: true },
        });

        if (existingCustomer) {
          customerId = existingCustomer.id;
        } else {
          // Create a guest customer account
          const guestUser = await tx.user.create({
            data: {
              name: callOrder.callerName || `Guest ${callOrder.callerPhone}`,
              email: `call-${Date.now()}@guest.lux.app`,
              phone: callOrder.callerPhone,
              password: await hash(`guest-${Date.now()}`, 10),
              role: "customer",
              address,
            },
          });
          customerId = guestUser.id;
        }

        const last = await tx.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
        const orderNumber = (last?.number ?? 100) + 1;

        const createdOrder = await tx.order.create({
          data: {
            number: orderNumber,
            hotelId: body.hotelId!,
            customerId,
            status: "preparing",
            type: orderType,
            address,
            dropoffLat: body.deliveryLat || callOrder.deliveryLat,
            dropoffLng: body.deliveryLng || callOrder.deliveryLng,
            total,
            deliveryFee,
            paymentMethod: body.paymentMethod || "cash",
            paymentStatus: "unpaid",
            preparingAt: new Date(),
            items: { create: orderItems },
          },
          include: orderInclude,
        });

        const updatedCall = await tx.callOrder.update({
          where: { id },
          data: {
            status: "submitted",
            orderId: createdOrder.id,
            deliveryAddress: address,
            deliveryLat: body.deliveryLat || callOrder.deliveryLat,
            deliveryLng: body.deliveryLng || callOrder.deliveryLng,
          },
        });

        return { order: createdOrder, updatedCallOrder: updatedCall };
      });

      notifyHotelNewOrder(body.hotelId, {
        id: order.id,
        number: order.number,
        type: order.type,
      });

      return Response.json({
        id: updatedCallOrder.id,
        status: "submitted",
        order: orderDto(order),
      });
    }

    // Regular update to draft
    const updated = await prisma.callOrder.update({
      where: { id },
      data: {
        ...(body.callerPhone !== undefined && { callerPhone: body.callerPhone.trim() }),
        ...(body.callerName !== undefined && { callerName: body.callerName.trim() }),
        ...(body.notes !== undefined && { notes: body.notes.trim() }),
        ...(body.deliveryAddress !== undefined && { deliveryAddress: body.deliveryAddress.trim() }),
        ...(typeof body.deliveryLat === "number" && { deliveryLat: body.deliveryLat }),
        ...(typeof body.deliveryLng === "number" && { deliveryLng: body.deliveryLng }),
      },
    });

    return Response.json({
      id: updated.id,
      callerPhone: updated.callerPhone,
      callerName: updated.callerName,
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["admin", "operator"]);
    const { id } = await ctx.params;

    const callOrder = await prisma.callOrder.findUnique({ where: { id } });
    if (!callOrder) return Response.json({ error: "Call order not found" }, { status: 404 });

    if (session.role === "operator" && callOrder.operatorId !== session.id) {
      return jsonError("Not allowed to access this call order", 403);
    }
    if (callOrder.status === "submitted" && callOrder.orderId) {
      return Response.json({ error: "Cannot delete submitted call orders" }, { status: 400 });
    }

    await prisma.callOrder.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
