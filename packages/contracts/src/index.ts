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

function readableUrlSlug(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function moduleUrlSlug(
  title: string | null | undefined,
  fallback?: string | null,
): string {
  return readableUrlSlug(title) || readableUrlSlug(fallback);
}

export function lessonUrlSlug(
  title: string | null | undefined,
  fallback?: string | null,
): string {
  return readableUrlSlug(title) || readableUrlSlug(fallback);
}

export const contentLocales = ["am", "en"] as const;
export type ContentLocale = (typeof contentLocales)[number];

export const moduleCardTypes = [
  "LESSON",
  "REFLECTION",
  "BRAIN_HACK",
  "QUIZ",
] as const;
export type ModuleCardType = (typeof moduleCardTypes)[number];

export const moduleCardTranslationSchema = z.object({
  locale: z.enum(contentLocales),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).default(""),
});
export type ModuleCardTranslation = z.infer<typeof moduleCardTranslationSchema>;

const moduleCardBaseSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(moduleCardTypes),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).default(""),
  translations: z.array(moduleCardTranslationSchema).max(2).optional(),
  lessonId: z.string().uuid().optional(),
  quizId: z.string().uuid().optional(),
});

export const moduleFlowCardSchema = moduleCardBaseSchema.superRefine(
  (card, context) => {
    if (
      card.translations &&
      new Set(card.translations.map((translation) => translation.locale))
        .size !== card.translations.length
    ) {
      context.addIssue({
        code: "custom",
        message: "A locale may only be provided once per card.",
        path: ["translations"],
      });
    }
    const descriptionValues = [
      card.description,
      ...(card.translations ?? []).map((translation) => translation.description),
    ];
    const hasDescription = descriptionValues.some(
      (value) => value.trim().length > 0,
    );
    if (card.type === "LESSON" && !card.lessonId) {
      context.addIssue({
        code: "custom",
        message: "Lesson cards need a lesson.",
        path: ["lessonId"],
      });
    }
    if (card.type === "QUIZ" && !card.quizId) {
      context.addIssue({
        code: "custom",
        message: "Quiz cards need a quiz.",
        path: ["quizId"],
      });
    }
    if (card.type === "REFLECTION" && !hasDescription) {
      context.addIssue({
        code: "custom",
        message: "Reflection cards need a prompt.",
        path: ["description"],
      });
    }
    if (card.type === "BRAIN_HACK" && !hasDescription) {
      context.addIssue({
        code: "custom",
        message: "Brain hack cards need strategy content.",
        path: ["description"],
      });
    }
  },
);
export type ModuleFlowCard = z.infer<typeof moduleFlowCardSchema>;

export const moduleCardFlowInputSchema = z
  .object({
    cards: z.array(moduleCardBaseSchema).max(100),
  })
  .superRefine(({ cards }, context) => {
    if (new Set(cards.map((card) => card.id)).size !== cards.length) {
      context.addIssue({
        code: "custom",
        message: "Card ids must be unique.",
        path: ["cards"],
      });
    }
    cards.forEach((card, index) => {
      const validation = moduleFlowCardSchema.safeParse(card);
      if (validation.success) return;
      for (const issue of validation.error.issues) {
        context.addIssue({
          ...issue,
          path: ["cards", index, ...issue.path],
        });
      }
    });
  });
export type ModuleCardFlowInput = z.infer<typeof moduleCardFlowInputSchema>;

export function resolveModuleCardContent(
  card: Pick<ModuleFlowCard, "title" | "description" | "translations">,
  locale: string,
) {
  const normalizedLocale: ContentLocale = locale === "en" ? "en" : "am";
  const translations = card.translations ?? [];
  const exact = translations.find(
    (translation) => translation.locale === normalizedLocale,
  );
  const amharic = translations.find(
    (translation) => translation.locale === "am",
  );
  const chosen =
    exact ??
    amharic ??
    (normalizedLocale === "am"
      ? undefined
      : translations.find((translation) => translation.locale === "en"));
  const title = chosen ? chosen.title.trim() : card.title.trim();
  const description = chosen
    ? chosen.description.trim()
    : card.description.trim();
  const contentLocale: ContentLocale = chosen?.locale ?? "am";
  return {
    title,
    description,
    contentLocale,
    translationFallback: contentLocale !== normalizedLocale,
  };
}

export function normalizeModuleCard(card: ModuleFlowCard, order: number) {
  const translations =
    card.translations && card.translations.length > 0
      ? card.translations
      : [
          {
            locale: "am" as const,
            title: card.title,
            description: card.description,
          },
        ];
  const base = resolveModuleCardContent(
    { title: card.title, description: card.description, translations },
    "am",
  );
  return {
    id: card.id,
    type: card.type,
    order,
    title: base.title,
    description: base.description,
    translations,
    ...(card.lessonId ? { lessonId: card.lessonId } : {}),
    ...(card.quizId ? { quizId: card.quizId } : {}),
  };
}
