import { config } from "dotenv";
config({ override: true });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

const connectionString =
  process.env.DATABASE_URL ??
  (process.env.NODE_ENV === "test"
    ? "postgresql://127.0.0.1:1/tikuret_test"
    : undefined);

if (!connectionString) {
  throw new Error("DATABASE_URL must be set before using the Prisma client.");
}

const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 });

declare global {
  var tikuretPrisma: PrismaClient | undefined;
}

export const prisma = globalThis.tikuretPrisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalThis.tikuretPrisma = prisma;
}