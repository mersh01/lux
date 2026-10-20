import { catchRoute, jsonError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";
import { inventoryItemDto } from "@/lib/inventory";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "read");
    const hotelId = actor.assignedHotelId;
    if (!hotelId) return Response.json({ error: "No hotel" }, { status: 404 });

    const url = new URL(request.url);
    const categoryId = url.searchParams.get("categoryId");

    const items = await prisma.inventoryItem.findMany({
      where: {
        hotelId,
        ...(categoryId ? { categoryId } : {}),
      },
      include: { category: { select: { name: true, nameAm: true, nameOm: true } } },
      orderBy: { name: "asc" },
    });

    return Response.json(items.map(inventoryItemDto));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "create");
    const hotelId = actor.assignedHotelId;
    if (!hotelId) return Response.json({ error: "No hotel" }, { status: 404 });

    const body = (await request.json()) as {
      name?: string;
      nameAm?: string;
      nameOm?: string;
      unit?: string;
      categoryId?: string;
      quantity?: number;
      minStock?: number;
      costPerUnit?: number;
    };

    if (body.categoryId) {
      const cat = await prisma.inventoryCategory.findFirst({ where: { id: body.categoryId, hotelId } });
      if (!cat) return jsonError("Invalid category for this hotel", 400);
    }

    if (!body.name?.trim()) {
      return Response.json({ error: "Name is required" }, { status: 400 });
    }

    const item = await prisma.inventoryItem.create({
      data: {
        hotelId,
        name: body.name.trim(),
        nameAm: body.nameAm?.trim() || "",
        nameOm: body.nameOm?.trim() || "",
        unit: body.unit || "kg",
        categoryId: body.categoryId || null,
        quantity: body.quantity ?? 0,
        minStock: body.minStock ?? 0,
        costPerUnit: body.costPerUnit ?? 0,
      },
      include: { category: { select: { name: true, nameAm: true, nameOm: true } } },
    });

    return Response.json(inventoryItemDto(item));
  } catch (error) {
    return catchRoute(error);
  }
}
