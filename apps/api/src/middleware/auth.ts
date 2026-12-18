import type { Context } from "hono";
import { jwtVerify } from "jose";
import { prisma } from "../db.js";
import type { Variables } from "../types.js";

export type AppContext = Context<{ Variables: Variables }>;

function readSecret(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  if (value.length < 32) {
    throw new Error(
      `Environment variable ${name} must be at least 32 characters long.`,
    );
  }
  return value;
}

export function accessTokenSecret() {
  return new TextEncoder().encode(readSecret("JWT_SECRET"));
}

export function refreshTokenSecret() {
  return new TextEncoder().encode(readSecret("JWT_REFRESH_SECRET"));
}

export function assertAuthSecrets() {
  const accessSecret = readSecret("JWT_SECRET");
  const refreshSecret = readSecret("JWT_REFRESH_SECRET");
  if (accessSecret === refreshSecret) {
    throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be different.");
  }
}

export async function authenticate(c: AppContext): Promise<string | null> {
  const authorization = c.req.header("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  let userId: string;
  try {
    const { payload } = await jwtVerify(authorization.slice(7), accessTokenSecret());
    if (typeof payload.sub !== "string") return null;
    userId = payload.sub;
  } catch {
    return null;
  }
  const user = await prisma.user.findFirst({
    where: { id: userId, status: "ACTIVE", deletedAt: null },
    select: { id: true },
  });
  return user?.id ?? null;
}

export function requireUser(c: AppContext) {
  return authenticate(c);
}

export async function hasPermission(userId: string, permissionKey: string) {
  const assignment = await prisma.userRole.findFirst({
    where: {
      userId,
      role: { permissions: { some: { permission: { key: permissionKey } } } },
    },
    select: { userId: true },
  });
  return assignment !== null;
}

export async function requirePermission(
  c: AppContext,
  permission: string,
): Promise<{ userId: string; denied?: never } | { denied: Response; userId?: never }> {
  const userId = await requireUser(c);
  if (!userId) {
    return {
      denied: c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401),
    };
  }
  if (!(await hasPermission(userId, permission))) {
    return {
      denied: c.json(
        { error: "FORBIDDEN", message: "You do not have permission to perform this action." },
        403,
      ),
    };
  }
  return { userId };
}
