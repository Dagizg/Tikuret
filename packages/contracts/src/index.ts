import { z } from "zod";

export const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(10).max(72),
  displayName: z.string().trim().min(1).max(80),
  preferredLanguage: z.enum(["am", "en"]).default("am"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(72),
});

export const goalSelectionSchema = z.object({
  goals: z.array(z.object({
    goalId: z.string().uuid(),
    priority: z.number().int().min(1).max(3),
  })).min(1).max(3),
});

export const assessmentAnswerSchema = z.object({
  questionId: z.string().uuid(),
  answer: z.number().int().min(0).max(4).nullable(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoalSelectionInput = z.infer<typeof goalSelectionSchema>;

export const lessonStageNames = ["reading", "takeaway", "quiz", "reflection"] as const;
export type LessonStage = (typeof lessonStageNames)[number];

export function getLessonStages(hasQuiz: boolean): LessonStage[] {
  return hasQuiz
    ? [...lessonStageNames]
    : lessonStageNames.filter((stage) => stage !== "quiz");
}

export function isLessonStageUnlocked(
  stage: LessonStage,
  completedStages: readonly string[],
  hasQuiz: boolean,
) {
  const stages = getLessonStages(hasQuiz);
  const stageIndex = stages.indexOf(stage);
  return stageIndex >= 0
    && stages.slice(0, stageIndex).every((previous) => completedStages.includes(previous));
}

export function nextLessonStage(
  completedStages: readonly string[],
  hasQuiz: boolean,
): LessonStage | null {
  return getLessonStages(hasQuiz).find((stage) => !completedStages.includes(stage)) ?? null;
}
