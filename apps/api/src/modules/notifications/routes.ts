import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../../db.js";
import { requireUser } from "../../middleware/auth.js";
import type { Variables } from "../../types.js";
import { readPagination } from "../../shared/pagination.js";
import {
  NOTIFICATION_CATEGORIES,
  defaultQuietHours,
  notificationCategoryLabels,
} from "./categories.js";

const notificationRoutes = new Hono<{ Variables: Variables }>();

const preferenceInput = z.object({
  preferences: z.array(z.object({
    category: z.enum(NOTIFICATION_CATEGORIES),
    enabled: z.boolean(),
    preferredTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
    quietHours: z.object({
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
    }).nullable().optional(),
  })).min(1).max(NOTIFICATION_CATEGORIES.length),
});

function mergedPreferences(
  saved: Array<{
    category: string;
    enabled: boolean;
    preferredTime: string | null;
    quietHours: unknown;
  }>,
  locale: "am" | "en",
) {
  return NOTIFICATION_CATEGORIES.map((category) => {
    const existing = saved.find((item) => item.category === category);
    return {
      category,
      label: notificationCategoryLabels[category][locale],
      enabled: existing?.enabled ?? true,
      preferredTime: existing?.preferredTime ?? null,
      quietHours: existing?.quietHours ?? defaultQuietHours,
    };
  });
}

notificationRoutes.get("/api/v1/notification-preferences", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const locale = c.req.query("locale") === "en" ? "en" : "am";
  const saved = await prisma.notificationPreference.findMany({ where: { userId } });
  return c.json(mergedPreferences(saved, locale));
});

notificationRoutes.put("/api/v1/notification-preferences", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const parsed = preferenceInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({
      error: "VALIDATION_ERROR",
      message: "Notification preferences are invalid.",
      details: parsed.error.issues.map(({ path, message }) => ({ path, message })),
    }, 400);
  }
  const seen = new Set<string>();
  for (const preference of parsed.data.preferences) {
    if (seen.has(preference.category)) {
      return c.json({ error: "DUPLICATE_CATEGORY", message: "Each notification category may appear once." }, 400);
    }
    seen.add(preference.category);
  }
  await prisma.$transaction(parsed.data.preferences.map((preference) => prisma.notificationPreference.upsert({
    where: { userId_category: { userId, category: preference.category } },
    create: {
      userId,
      category: preference.category,
      enabled: preference.enabled,
      preferredTime: preference.preferredTime ?? null,
      quietHours: preference.quietHours ?? defaultQuietHours,
    },
    update: {
      enabled: preference.enabled,
      preferredTime: preference.preferredTime ?? null,
      quietHours: preference.quietHours ?? defaultQuietHours,
    },
  })));
  const locale = c.req.query("locale") === "en" ? "en" : "am";
  return c.json(mergedPreferences(
    await prisma.notificationPreference.findMany({ where: { userId } }),
    locale,
  ));
});

notificationRoutes.post("/api/v1/device-tokens", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const parsed = z.object({
    token: z.string().trim().min(8).max(400),
    platform: z.enum(["ios", "android", "web"]),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "VALIDATION_ERROR", message: "Device token is invalid." }, 400);
  }
  const device = await prisma.deviceToken.upsert({
    where: { token: parsed.data.token },
    create: { userId, token: parsed.data.token, platform: parsed.data.platform },
    update: { userId, platform: parsed.data.platform, isActive: true },
  });
  return c.json(device, 201);
});

notificationRoutes.delete("/api/v1/device-tokens/:id", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const device = await prisma.deviceToken.findFirst({ where: { id: c.req.param("id"), userId } });
  if (!device) return c.json({ error: "NOT_FOUND", message: "Device token not found." }, 404);
  await prisma.deviceToken.update({ where: { id: device.id }, data: { isActive: false } });
  return c.body(null, 204);
});

notificationRoutes.get("/api/v1/notifications", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  return c.json(await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: page.limit,
    skip: page.offset,
  }));
});

notificationRoutes.post("/api/v1/notifications/:id/read", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const notification = await prisma.notification.findFirst({
    where: { id: c.req.param("id"), userId },
    select: { id: true },
  });
  if (!notification) return c.json({ error: "NOT_FOUND", message: "Notification not found." }, 404);
  return c.json(await prisma.notification.update({
    where: { id: notification.id },
    data: { readAt: new Date(), status: "READ" },
  }));
});

export { notificationRoutes };
