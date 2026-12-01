import { PrismaClient } from "@prisma/client";

declare global {
  var __slayyPrisma: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma: PrismaClient =
  globalThis.__slayyPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__slayyPrisma = prisma;
}
