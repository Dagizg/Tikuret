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

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/**
 * Send a transactional email through Resend. Set RESEND_API_KEY and EMAIL_FROM
 * in production. When RESEND_API_KEY is missing outside production, the message
 * is printed to the console so local flows still work.
 */
export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Tikuret <onboarding@resend.dev>";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[tikuret-email] ${input.subject} → ${input.to}\n${input.text}`);
      return;
    }
    console.error("[tikuret-email] RESEND_API_KEY is not set. Email was not sent.");
    return;
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(
        `[tikuret-email] Resend rejected the email (${response.status}). ${body.slice(0, 500)}`,
      );
    }
  } catch (error) {
    console.error(
      `[tikuret-email] Could not send email: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
