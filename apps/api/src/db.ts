import { PrismaClient } from "@prisma/client";

declare global {
  var tikuretPrisma: PrismaClient | undefined;
}

export const prisma = globalThis.tikuretPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.tikuretPrisma = prisma;
}
