import { PrismaClient } from "@/generated/prisma";

const globalForPrisma = globalThis as unknown as { luxPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.luxPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.luxPrisma = prisma;
