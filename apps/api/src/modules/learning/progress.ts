import type { Prisma } from "../../generated/prisma/client.js";
import {
  getLessonStages,
  isLessonStageUnlocked,
  type LessonStage,
} from "@tikuret/contracts";

type StageCompletion =
  | { ok: true; lessonId: string; completedStages: string[]; status: string }
  | { ok: false; status: 404 | 409; error: string; message: string };

export async function completeLessonStage(
  transaction: Prisma.TransactionClient,
  userId: string,
  lessonId: string,
  stage: LessonStage,
  now: Date,
  reflection?: string,
): Promise<StageCompletion> {
  const lesson = await transaction.lesson.findFirst({
    where: {
      id: lessonId,
      status: "PUBLISHED",
      module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
    },
    select: {
      id: true,
      moduleId: true,
      order: true,
      quizzes: { where: { status: "PUBLISHED" }, select: { id: true } },
    },
  });
  if (!lesson) {
    return {
      ok: false,
      status: 404,
      error: "NOT_FOUND",
      message: "Published lesson not found.",
    };
  }

  const earlierIncompleteLesson = await transaction.lesson.findFirst({
    where: {
      moduleId: lesson.moduleId,
      status: "PUBLISHED",
      order: { lt: lesson.order },
      progress: { none: { userId, status: "COMPLETED" } },
    },
    select: { id: true },
  });
  if (earlierIncompleteLesson) {
    return {
      ok: false,
      status: 409,
      error: "STAGE_LOCKED",
      message: "Complete the previous lesson before continuing.",
    };
  }

  const hasQuiz = lesson.quizzes.length > 0;
  const progress = await transaction.lessonProgress.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  });
  const completedStages = progress?.status === "COMPLETED"
    ? getLessonStages(hasQuiz)
    : progress?.completedStages ?? [];
  if (!isLessonStageUnlocked(stage, completedStages, hasQuiz)) {
    return {
      ok: false,
      status: 409,
      error: "STAGE_LOCKED",
      message: "Complete the previous card before continuing.",
    };
  }
  if (
    stage === "quiz"
    && !await transaction.quizAttempt.findFirst({
      where: {
        userId,
        status: "COMPLETED",
        quiz: { lessonId },
      },
      select: { id: true },
    })
  ) {
    return {
      ok: false,
      status: 409,
      error: "STAGE_LOCKED",
      message: "Submit the knowledge check before continuing.",
    };
  }

  const nextCompletedStages = getLessonStages(hasQuiz)
    .filter((item) => completedStages.includes(item) || item === stage);
  const isLessonComplete = nextCompletedStages.includes("reflection");
  const status = isLessonComplete ? "COMPLETED" : "IN_PROGRESS";
  const reflectionValue = stage === "reflection" && reflection !== undefined
    ? reflection.trim().slice(0, 5000) || null
    : undefined;
  await transaction.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: {
      userId,
      lessonId,
      status,
      completedStages: nextCompletedStages,
      reflection: reflectionValue ?? null,
      completedAt: isLessonComplete ? now : null,
    },
    update: {
      status,
      completedStages: nextCompletedStages,
      ...(reflectionValue !== undefined ? { reflection: reflectionValue } : {}),
      completedAt: isLessonComplete ? now : progress?.completedAt ?? null,
    },
  });

  if (isLessonComplete && progress?.status !== "COMPLETED") {
    const [lessonCount, completedCount] = await Promise.all([
      transaction.lesson.count({
        where: { moduleId: lesson.moduleId, status: "PUBLISHED" },
      }),
      transaction.lessonProgress.count({
        where: {
          userId,
          status: "COMPLETED",
          lesson: { moduleId: lesson.moduleId, status: "PUBLISHED" },
        },
      }),
    ]);
    await transaction.moduleProgress.upsert({
      where: { userId_moduleId: { userId, moduleId: lesson.moduleId } },
      create: {
        userId,
        moduleId: lesson.moduleId,
        status: completedCount >= lessonCount ? "COMPLETED" : "IN_PROGRESS",
        completionPercentage: lessonCount === 0
          ? 0
          : Math.round((completedCount / lessonCount) * 100),
        startedAt: now,
        completedAt: completedCount >= lessonCount ? now : null,
      },
      update: {
        status: completedCount >= lessonCount ? "COMPLETED" : "IN_PROGRESS",
        completionPercentage: lessonCount === 0
          ? 0
          : Math.round((completedCount / lessonCount) * 100),
        completedAt: completedCount >= lessonCount ? now : null,
      },
    });
    await transaction.userActivity.create({
      data: { userId, activityType: "LESSON_COMPLETED", entityId: lessonId },
    });
  }

  return { ok: true, lessonId, completedStages: nextCompletedStages, status };
}
