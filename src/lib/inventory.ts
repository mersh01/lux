/**
 * Inventory management helpers.
 * Handles stock validation, low-stock detection, and usage tracking.
 */

import { prisma } from "./prisma";

export const INVENTORY_UNITS = ["kg", "g", "liter", "ml", "piece", "pack", "bottle", "dozen", "box"] as const;
export type InventoryUnit = (typeof INVENTORY_UNITS)[number];

export const LOG_REASONS = ["restock", "usage", "waste", "adjustment", "transfer"] as const;
export type LogReason = (typeof LOG_REASONS)[number];

export function isInventoryUnit(value: unknown): value is InventoryUnit {
  return typeof value === "string" && (INVENTORY_UNITS as readonly string[]).includes(value);
}

export function isLogReason(value: unknown): value is LogReason {
  return typeof value === "string" && (LOG_REASONS as readonly string[]).includes(value);
}

/**
 * Get items with low stock for a hotel.
 */
export async function getLowStockItems(hotelId: string) {
  const items = await prisma.inventoryItem.findMany({
    where: {
      hotelId,
      minStock: { gt: 0 },
    },
    include: { category: { select: { name: true, nameAm: true, nameOm: true } } },
    orderBy: { name: "asc" },
  });
  return items.filter((item) => item.quantity <= item.minStock);
}

/**
 * Record a stock change and update the item quantity.
 */
export async function recordStockChange(input: {
  itemId: string;
  change: number;
  reason: string;
  note?: string;
  actorId?: string;
}) {
  return await prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id: input.itemId } });
    const newQty = item.quantity + input.change;
    if (newQty < 0) throw Object.assign(new Error("Insufficient stock"), { status: 400 });

    const updated = await tx.inventoryItem.update({
      where: { id: input.itemId },
      data: {
        quantity: { increment: input.change },
        ...(input.change > 0 ? { lastRestocked: new Date() } : {}),
      },
    });

    await tx.inventoryLog.create({
      data: {
        itemId: input.itemId,
        change: input.change,
        reason: input.reason,
        note: input.note ?? "",
        actorId: input.actorId ?? "",
      },
    });

    return updated;
  });
}

/**
 * Get stock summary for a hotel's inventory.
 */
export async function getInventorySummary(hotelId: string) {
  const [totalItems, lowStockCount, valueResult] = await Promise.all([
    prisma.inventoryItem.count({ where: { hotelId } }),
    prisma
      .$queryRaw<[{ count: bigint | number }]>`SELECT COUNT(*)::int as count FROM "InventoryItem" WHERE "hotelId" = ${hotelId} AND quantity <= "minStock"`
      .then((r) => Number(r[0]?.count ?? 0)),
    prisma
      .$queryRaw<[{ total: number | null }]>`SELECT SUM(quantity * "costPerUnit") as total FROM "InventoryItem" WHERE "hotelId" = ${hotelId}`
      .then((r) => Number(r[0]?.total ?? 0)),
  ]);

  return {
    totalItems,
    lowStockCount,
    estimatedValue: valueResult,
  };
}

export interface InventoryItemDto {
  id: string;
  hotelId: string;
  categoryId: string | null;
  categoryName?: string;
  categoryNameAm?: string;
  categoryNameOm?: string;
  name: string;
  nameAm: string;
  nameOm: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPerUnit: number;
  lastRestocked: string | null;
  isLowStock: boolean;
  createdAt: string;
}

export function inventoryItemDto(item: {
  id: string;
  hotelId: string;
  categoryId: string | null;
  name: string;
  nameAm: string;
  nameOm: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPerUnit: number;
  lastRestocked: Date | null;
  createdAt: Date;
  category?: { name: string; nameAm: string; nameOm: string } | null;
}): InventoryItemDto {
  return {
    id: item.id,
    hotelId: item.hotelId,
    categoryId: item.categoryId,
    categoryName: item.category?.name,
    categoryNameAm: item.category?.nameAm,
    categoryNameOm: item.category?.nameOm,
    name: item.name,
    nameAm: item.nameAm,
    nameOm: item.nameOm,
    unit: item.unit,
    quantity: item.quantity,
    minStock: item.minStock,
    costPerUnit: item.costPerUnit,
    lastRestocked: item.lastRestocked?.toISOString() ?? null,
    isLowStock: item.minStock > 0 && item.quantity <= item.minStock,
    createdAt: item.createdAt.toISOString(),
  };
}
