import { Hono } from "hono";
import { prisma } from "../../db.js";
import { requirePermission } from "../../middleware/auth.js";
import type { Variables } from "../../types.js";

const analyticsRoutes = new Hono<{ Variables: Variables }>();

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

analyticsRoutes.get("/api/v1/admin/analytics", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;

  const since = startOfDay(new Date(Date.now() - 13 * 24 * 60 * 60 * 1000));
  const [
    users,
    activeLearners,
    enrollments,
    lessonCompletions,
    assessmentAttempts,
    quizAttempts,
    focusSessions,
    reflections,
    habits,
    modules,
    lessons,
    activity,
    recentAudit,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, status: "ACTIVE" } }),
    prisma.userEnrollment.count(),
    prisma.lessonProgress.count({ where: { status: "COMPLETED" } }),
    prisma.assessmentAttempt.count({ where: { status: "COMPLETED" } }),
    prisma.quizAttempt.count({ where: { status: "COMPLETED" } }),
    prisma.focusSession.count({ where: { status: "COMPLETED" } }),
    prisma.dailyReflection.count(),
    prisma.habit.count({ where: { status: "ACTIVE" } }),
    prisma.learningModule.findMany({
      select: {
        id: true,
        slug: true,
        order: true,
        translations: { select: { locale: true, title: true } },
        _count: { select: { lessons: true } },
      },
      orderBy: { order: "asc" },
    }),
    prisma.lesson.findMany({ select: { id: true, contentVersion: true, translations: { select: { locale: true } } } }),
    prisma.userActivity.findMany({
      where: { occurredAt: { gte: since } },
      select: { activityType: true, occurredAt: true },
      orderBy: { occurredAt: "asc" },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { actor: { select: { email: true } } },
    }),
  ]);

  const weekdays = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(since);
    date.setDate(since.getDate() + index);
    return date;
  });
  const activityByDay = weekdays.map((date) => {
    const next = new Date(date);
    next.setDate(date.getDate() + 1);
    const dayActivity = activity.filter((item) => item.occurredAt >= date && item.occurredAt < next);
    return {
      date: date.toISOString().slice(0, 10),
      lessons: dayActivity.filter((item) => item.activityType === "LESSON_COMPLETED").length,
      quizzes: dayActivity.filter((item) => item.activityType === "QUIZ_COMPLETED").length,
      assessments: dayActivity.filter((item) => item.activityType === "ASSESSMENT_COMPLETED").length,
      focusSessions: dayActivity.filter((item) => item.activityType === "FOCUS_SESSION_COMPLETED").length,
      total: dayActivity.length,
    };
  });

  const translationCompleteness = modules.map((module) => {
    const am = module.translations.some((translation) => translation.locale === "am");
    const en = module.translations.some((translation) => translation.locale === "en");
    return {
      id: module.id,
      slug: module.slug,
      order: module.order,
      title: module.translations.find((translation) => translation.locale === "am")?.title ?? module.slug,
      lessons: module._count.lessons,
      am,
      en,
      complete: am && en,
    };
  });

  return c.json({
    totals: {
      users,
      activeLearners,
      enrollments,
      lessonCompletions,
      assessmentAttempts,
      quizAttempts,
      focusSessions,
      reflections,
      habits,
      modules: modules.length,
      lessons: lessons.length,
    },
    translationCompleteness: {
      modules: translationCompleteness,
      completeModules: translationCompleteness.filter((item) => item.complete).length,
      completeLessons: lessons.filter((lesson) => {
        const locales = new Set(lesson.translations.map((translation) => translation.locale));
        return locales.has("am") && locales.has("en");
      }).length,
      totalLessons: lessons.length,
    },
    weeklyActivity: activityByDay,
    recentAudit: recentAudit.map((entry) => ({
      id: entry.id,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      actor: entry.actor?.email ?? "system",
      createdAt: entry.createdAt,
    })),
  });
});

export { analyticsRoutes };
