import { Hono } from "hono";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../db.js";
import { requireUser } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rate-limit.js";
import type { Variables } from "../../types.js";
import { hashAuthToken, issueAuthToken, sendTransactionalEmail } from "./tokens.js";

const authRecoveryRoutes = new Hono<{ Variables: Variables }>();

const devTokenPayload = (token: string) =>
  process.env.NODE_ENV === "production" ? {} : { devToken: token };

authRecoveryRoutes.post(
  "/api/v1/auth/forgot-password",
  rateLimit({ windowMs: 15 * 60_000, max: 5 }),
  async (c) => {
    const parsed = z.object({ email: z.email() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "VALIDATION_ERROR", message: "Enter a valid email address." }, 400);
    }
    const user = await prisma.user.findFirst({
      where: { email: parsed.data.email.toLowerCase(), status: "ACTIVE", deletedAt: null },
      select: { id: true, email: true },
    });
    if (!user) {
      // Do not reveal whether an account exists.
      return c.json({ status: "sent" });
    }
    const token = await issueAuthToken(user.id, "RESET_PASSWORD", 60);
    await sendTransactionalEmail({
      to: user.email,
      subject: "Tikuret password reset · የይለፍ ቃል ማደሻ",
      text: `Use this code to reset your Tikuret password. It expires in 60 minutes.\n\n${token}\n\nIf you did not request this, you can ignore this message.`,
    });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "PASSWORD_RESET_REQUESTED", resourceType: "user", resourceId: user.id },
    });
    return c.json({ status: "sent", ...devTokenPayload(token) });
  },
);

authRecoveryRoutes.post(
  "/api/v1/auth/reset-password",
  rateLimit({ windowMs: 15 * 60_000, max: 10 }),
  async (c) => {
    const parsed = z.object({
      token: z.string().min(20).max(200),
      password: z.string().min(10).max(72),
    }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({
        error: "VALIDATION_ERROR",
        message: "Password reset details are invalid. Passwords need at least 10 characters.",
      }, 400);
    }
    const record = await prisma.authToken.findFirst({
      where: {
        type: "RESET_PASSWORD",
        tokenHash: hashAuthToken(parsed.data.token),
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: { select: { id: true, status: true } } },
    });
    if (!record || record.user.status !== "ACTIVE") {
      return c.json({ error: "INVALID_TOKEN", message: "This reset code is invalid or has expired." }, 400);
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.auditLog.create({
        data: { actorId: record.userId, action: "PASSWORD_RESET_COMPLETED", resourceType: "user", resourceId: record.userId },
      }),
    ]);
    return c.json({ status: "password_reset" });
  },
);

authRecoveryRoutes.post("/api/v1/auth/verify-email", async (c) => {
  const parsed = z.object({ token: z.string().min(20).max(200) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "VALIDATION_ERROR", message: "Verification token is invalid." }, 400);
  }
  const record = await prisma.authToken.findFirst({
    where: {
      type: "VERIFY_EMAIL",
      tokenHash: hashAuthToken(parsed.data.token),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (!record) {
    return c.json({ error: "INVALID_TOKEN", message: "This verification link is invalid or has expired." }, 400);
  }
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: now } }),
    prisma.authToken.update({ where: { id: record.id }, data: { usedAt: now } }),
    prisma.auditLog.create({
      data: { actorId: record.userId, action: "EMAIL_VERIFIED", resourceType: "user", resourceId: record.userId },
    }),
  ]);
  return c.json({ status: "verified" });
});

authRecoveryRoutes.post("/api/v1/auth/guardian-consent", async (c) => {
  const parsed = z.object({ token: z.string().min(20).max(200) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "VALIDATION_ERROR", message: "Guardian consent code is invalid." }, 400);
  }
  const record = await prisma.authToken.findFirst({
    where: {
      type: "GUARDIAN_CONSENT",
      tokenHash: hashAuthToken(parsed.data.token),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (!record) {
    return c.json({ error: "INVALID_TOKEN", message: "This guardian consent code is invalid or has expired." }, 400);
  }
  const now = new Date();
  await prisma.$transaction([
    prisma.consentRecord.updateMany({
      where: { userId: record.userId, consentType: "guardian_assessment", granted: false },
      data: { granted: true, grantedAt: now, withdrawnAt: null },
    }),
    prisma.authToken.update({ where: { id: record.id }, data: { usedAt: now } }),
    prisma.auditLog.create({
      data: {
        actorId: record.userId,
        action: "GUARDIAN_CONSENT_GRANTED",
        resourceType: "consent",
        resourceId: record.id,
      },
    }),
  ]);
  return c.json({ status: "guardian_consent_granted" });
});

authRecoveryRoutes.post("/api/v1/auth/resend-verification", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, emailVerifiedAt: true },
  });
  if (!user) return c.json({ error: "NOT_FOUND", message: "User not found." }, 404);
  if (user.emailVerifiedAt) return c.json({ status: "already_verified" });
  const token = await issueAuthToken(user.id, "VERIFY_EMAIL", 24 * 60);
  await sendTransactionalEmail({
    to: user.email,
    subject: "Verify your Tikuret email · ኢሜይልዎን ያረጋግጡ",
    text: `Use this code to verify your Tikuret email address. It expires in 24 hours.\n\n${token}`,
  });
  return c.json({ status: "sent", ...devTokenPayload(token) });
});

export { authRecoveryRoutes };
