import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../db.js";

export type AuthTokenType = "RESET_PASSWORD" | "VERIFY_EMAIL" | "GUARDIAN_CONSENT";

export function hashAuthToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueAuthToken(userId: string, type: AuthTokenType, ttlMinutes: number) {
  const token = randomBytes(32).toString("hex");
  await prisma.authToken.updateMany({
    where: { userId, type, usedAt: null },
    data: { usedAt: new Date() },
  });
  await prisma.authToken.create({
    data: {
      userId,
      type,
      tokenHash: hashAuthToken(token),
      expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
    },
  });
  return token;
}

/**
 * Development notifier. Production deployments should replace this with the
 * configured transactional email provider; the token is never logged outside
 * development.
 */
export function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
}) {
  if (process.env.NODE_ENV !== "production") {
    console.info(`[tikuret-email] ${input.subject} → ${input.to}\n${input.text}`);
  }
}
