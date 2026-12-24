import { Context, Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { zValidator } from "@hono/zod-validator";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  getLessonStages,
  isLessonStageUnlocked,
  lessonStageNames,
  moduleCardFlowInputSchema,
  moduleFlowCardSchema,
  lessonUrlSlug,
  moduleUrlSlug,
  normalizeModuleCard,
  nextLessonStage,
  registerSchema,
  loginSchema,
  resolveModuleCardContent,
} from "@tikuret/contracts";
import { prisma } from "./db.js";
import {
  accessTokenSecret,
  authenticate,
  hasPermission,
  refreshTokenSecret,
  requirePermission,
  requireUser,
} from "./middleware/auth.js";
import type { Variables } from "./types.js";
import { normalizeLocale, translationFor } from "./shared/translations.js";
import { logger } from "./shared/logger.js";
import { readPagination } from "./shared/pagination.js";
import { requestContext } from "./middleware/request-context.js";
import { assessmentRoutes, localizedRecommendationReasons } from "./modules/assessments/routes.js";
import { buildRecommendations } from "./modules/assessments/scoring.js";
import { notificationRoutes } from "./modules/notifications/routes.js";
import { learningPathRoutes } from "./modules/learning-paths/routes.js";
import { analyticsRoutes } from "./modules/analytics/routes.js";
import { authRecoveryRoutes } from "./modules/auth/recovery-routes.js";
import {
  issueAuthToken,
  sendTransactionalEmail,
} from "./modules/auth/tokens.js";
import {
  gradeQuiz,
  gradeQuizAnswer,
  type QuizAnswerInput,
  type QuizQuestionRecord,
} from "./modules/quizzes/scoring.js";
import {
  parseQuizConfiguration,
  shuffle,
} from "./modules/quizzes/configuration.js";
import { completeLessonStage } from "./modules/learning/progress.js";
import { rateLimit } from "./middleware/rate-limit.js";
import { openapiDocument } from "./openapi.js";

const app = new Hono<{ Variables: Variables }>();

const configuredCorsOrigins = process.env.CORS_ORIGIN?.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean) ?? ["http://localhost:3000"];
const corsOrigins =
  process.env.NODE_ENV === "production"
    ? configuredCorsOrigins
    : [
        ...new Set([
          ...configuredCorsOrigins,
          "http://localhost:3000",
          "http://127.0.0.1:3000",
          "http://localhost:8081",
          "http://127.0.0.1:8081",
        ]),
      ];

function isPrivateDevOrigin(origin: string) {
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === "localhost"
      || hostname === "127.0.0.1"
      || hostname === "::1"
      || /^10\./.test(hostname)
      || /^192\.168\./.test(hostname)
      || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
    );
  } catch {
    return false;
  }
}

// In development, allow the web dev server on any local or LAN address.
// Production keeps the strict configured origin list.
const corsOrigin: string[] | ((origin: string) => string | null) =
  process.env.NODE_ENV === "production"
    ? corsOrigins
    : (origin) => {
        if (!origin) return null;
        if (corsOrigins.includes(origin)) return origin;
        return isPrivateDevOrigin(origin) ? origin : null;
      };

app.use("*", requestContext());
app.use("*", secureHeaders());
app.use(
  "*",
  cors({
    origin: corsOrigin,
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type", "X-Request-Id"],
    exposeHeaders: ["X-Request-Id"],
  }),
);

app.onError((error, c) => {
  const requestId = c.get("requestId");
  logger.error(
    {
      requestId,
      method: c.req.method,
      path: c.req.path,
      error: logger.serializeError(error),
    },
    "request.unhandled_error",
  );
  return c.json(
    {
      error: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      ...(requestId ? { requestId } : {}),
    },
    500,
  );
});

app.get("/", (c) =>
  c.json({
    name: "Tikuret API",
    health: "/health",
    openapi: "/api/v1/openapi.json",
  }),
);

app.get("/health", async (c) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({ status: "ok", database: "connected" });
  } catch {
    return c.json({ status: "degraded", database: "unavailable" }, 503);
  }
});

app.get("/api/v1/openapi.json", (c) => c.json(openapiDocument));

async function signAccessToken(userId: string) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(accessTokenSecret());
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function createSession(userId: string) {
  const sessionId = randomUUID();
  const refreshToken = await new SignJWT({ sub: userId, sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(refreshTokenSecret());
  await prisma.session.create({
    data: {
      id: sessionId,
      userId,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  return { accessToken: await signAccessToken(userId), refreshToken };
}

app.post(
  "/api/v1/auth/register",
  zValidator("json", registerSchema),
  async (c) => {
    const input = c.req.valid("json");
    const existing = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });
    if (existing) {
      return c.json(
        {
          error: "EMAIL_IN_USE",
          message: "An account already exists for this email.",
        },
        409,
      );
    }
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        profile: {
          create: {
            displayName: input.displayName,
            preferredLanguage: input.preferredLanguage,
          },
        },
      },
      include: { profile: true },
    });
    const verificationToken = await issueAuthToken(
      user.id,
      "VERIFY_EMAIL",
      24 * 60,
    );
    await sendTransactionalEmail({
      to: user.email,
      subject: "Welcome to Tikuret · እንኳን ወደ ትኩረት በደህና መጡ",
      text: `Verify your email with this code. It expires in 24 hours.\n\n${verificationToken}`,
    });
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "USER_REGISTERED",
        resourceType: "user",
        resourceId: user.id,
      },
    });
    const tokens = await createSession(user.id);
    return c.json(
      {
        user: { id: user.id, email: user.email, profile: user.profile },
        emailVerificationSent: true,
        ...(process.env.NODE_ENV !== "production"
          ? { verificationDevToken: verificationToken }
          : {}),
        ...tokens,
      },
      201,
    );
  },
);

app.post("/api/v1/auth/login", zValidator("json", loginSchema), async (c) => {
  const input = c.req.valid("json");
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: {
      profile: true,
      roles: { include: { role: { select: { name: true } } } },
    },
  });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    return c.json(
      {
        error: "INVALID_CREDENTIALS",
        message: "Email or password is incorrect.",
      },
      401,
    );
  }
  if (user.status !== "ACTIVE") {
    return c.json(
      { error: "ACCOUNT_DISABLED", message: "This account is not active." },
      403,
    );
  }
  const canAccessAdmin = await hasPermission(user.id, "content.view");
  return c.json({
    user: {
      id: user.id,
      email: user.email,
      profile: user.profile,
      roles: user.roles.map((item) => item.role.name),
    },
    canAccessAdmin,
    ...(await createSession(user.id)),
  });
});

const localeQuery = z.object({ locale: z.enum(["am", "en"]).default("am") });

type ModuleTopicLink = {
  topic: {
    id: string;
    slug: string;
    order: number;
    translations: Array<{ locale: string; title: string }>;
  };
};

function moduleTopicsFor(links: ModuleTopicLink[], locale: string) {
  return links
    .map(({ topic }) => ({
      id: topic.id,
      slug: topic.slug,
      order: topic.order,
      ...translationFor(topic.translations, locale),
    }))
    .sort((a, b) => a.order - b.order);
}
const goalsInput = z
  .object({
    goals: z
      .array(
        z.object({
          goalId: z.string().uuid(),
          priority: z.number().int().min(1).max(3),
        }),
      )
      .min(1)
      .max(3),
  })
  .superRefine(({ goals }, context) => {
    if (new Set(goals.map((goal) => goal.goalId)).size !== goals.length) {
      context.addIssue({
        code: "custom",
        message: "Goal choices must be unique.",
        path: ["goals"],
      });
    }
    if (new Set(goals.map((goal) => goal.priority)).size !== goals.length) {
      context.addIssue({
        code: "custom",
        message: "Goal priorities must be unique.",
        path: ["goals"],
      });
    }
  });

const focusCreateInput = z.object({
  plannedDuration: z.number().int().min(1).max(180),
  taskDescription: z.string().trim().max(240).optional(),
});
const focusUpdateInput = z.object({
  action: z.enum(["pause", "resume", "complete", "reset"]),
  taskDescription: z.string().trim().max(240).optional(),
});
const reflectionInput = z.object({
  reflectionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mood: z.number().int().min(1).max(5).nullable().optional(),
  proudOf: z.string().max(2000).nullable().optional(),
  challenges: z.string().max(2000).nullable().optional(),
  tomorrowIntention: z.string().max(1000).nullable().optional(),
});
const habitInput = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  frequency: z
    .array(z.number().int().min(0).max(6))
    .min(1)
    .max(7)
    .default([0, 1, 2, 3, 4, 5, 6]),
});
const quizAnswerInput = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        selectedOptionIds: z.array(z.string().uuid()).max(20).optional(),
        selfAssessment: z.enum(["understood", "review"]).optional(),
      }),
    )
    .min(1),
});

type QuizQuestionWithContent = {
  id: string;
  questionType: string;
  order: number;
  points: number;
  configuration: unknown;
  translations: Array<{
    locale: string;
    questionText: string;
    explanation: string | null;
  }>;
  options: Array<{
    id: string;
    optionKey: string;
    isCorrect: boolean;
    order: number;
    translations: Array<{ locale: string; label: string }>;
  }>;
};

type QuizWithContent = {
  id: string;
  title: string;
  version: number;
  passingScore: number;
  maxAttempts: number | null;
  configuration: unknown;
  questions: QuizQuestionWithContent[];
};

function orderedQuizQuestions(quiz: QuizWithContent, questionOrder: unknown) {
  if (!Array.isArray(questionOrder))
    return [...quiz.questions].sort((left, right) => left.order - right.order);
  const byId = new Map(
    quiz.questions.map((question) => [question.id, question]),
  );
  const ordered = questionOrder.flatMap((id) => {
    if (typeof id !== "string") return [];
    const question = byId.get(id);
    return question ? [question] : [];
  });
  for (const question of quiz.questions) {
    if (!ordered.includes(question)) ordered.push(question);
  }
  return ordered;
}

function quizPayload(
  quiz: QuizWithContent,
  locale: "am" | "en",
  questionOrder: unknown,
  includeCorrectAnswers: boolean,
) {
  const configuration = parseQuizConfiguration(quiz.configuration);
  return {
    id: quiz.id,
    title: quiz.title,
    version: quiz.version,
    passingScore: quiz.passingScore,
    maxAttempts: quiz.maxAttempts,
    configuration,
    questions: orderedQuizQuestions(quiz, questionOrder).map((question) => ({
      id: question.id,
      order: question.order,
      questionType: question.questionType,
      points: question.points,
      difficulty:
        typeof question.configuration === "object" &&
        question.configuration !== null &&
        !Array.isArray(question.configuration) &&
        typeof (question.configuration as Record<string, unknown>)
          .difficulty === "string"
          ? (question.configuration as Record<string, string>).difficulty
          : null,
      ...translationFor(question.translations, locale),
      options: question.options
        .slice()
        .sort((left, right) => left.order - right.order)
        .map((option) => ({
          id: option.id,
          order: option.order,
          ...translationFor(option.translations, locale),
          ...(includeCorrectAnswers ? { isCorrect: option.isCorrect } : {}),
        })),
    })),
  };
}

function quizQuestionRecords(
  questions: QuizQuestionWithContent[],
): QuizQuestionRecord[] {
  return questions.map((question) => ({
    id: question.id,
    questionType: question.questionType,
    points: question.points,
    options: question.options.map((option) => ({
      id: option.id,
      optionKey: option.optionKey,
      isCorrect: option.isCorrect,
    })),
  }));
}

function storedQuizAnswer(
  question: QuizQuestionWithContent,
  selectedOptions: unknown,
): QuizAnswerInput {
  const values = Array.isArray(selectedOptions)
    ? selectedOptions.filter(
        (value): value is string => typeof value === "string",
      )
    : [];
  if (question.questionType === "SELF_CHECK") {
    return {
      questionId: question.id,
      selfAssessment: values[0] === "understood" ? "understood" : "review",
    };
  }
  return { questionId: question.id, selectedOptionIds: values };
}

function quizResultPayload(
  attempt: {
    id: string;
    quizId: string;
    quizVersion: number;
    score: number | null;
    completedAt: Date | null;
    questionOrder: unknown;
    quiz: QuizWithContent;
    answers: Array<{
      questionId: string;
      selectedOptions: unknown;
      isCorrect: boolean;
      pointsAwarded: number;
    }>;
  },
  locale: "am" | "en",
) {
  const configuration = parseQuizConfiguration(attempt.quiz.configuration);
  const questions = orderedQuizQuestions(attempt.quiz, attempt.questionOrder);
  const answers = new Map(
    attempt.answers.map((answer) => [answer.questionId, answer]),
  );
  const score = attempt.score ?? 0;
  return {
    id: attempt.id,
    quizId: attempt.quizId,
    quizVersion: attempt.quizVersion,
    score,
    passingScore: attempt.quiz.passingScore,
    passed: score >= attempt.quiz.passingScore,
    completedAt: attempt.completedAt,
    feedback: configuration,
    questions: questions.map((question) => {
      const answer = answers.get(question.id);
      const selectedOptions = Array.isArray(answer?.selectedOptions)
        ? answer.selectedOptions.filter(
            (value): value is string => typeof value === "string",
          )
        : [];
      return {
        id: question.id,
        order: question.order,
        questionType: question.questionType,
        points: question.points,
        ...translationFor(question.translations, locale),
        options: question.options
          .slice()
          .sort((left, right) => left.order - right.order)
          .map((option) => ({
            id: option.id,
            order: option.order,
            isCorrect: configuration.showExplanations
              ? option.isCorrect
              : undefined,
            ...translationFor(option.translations, locale),
          })),
        selectedOptionIds: selectedOptions,
        isCorrect: answer?.isCorrect ?? false,
        pointsAwarded: answer?.pointsAwarded ?? 0,
        explanation: configuration.showExplanations
          ? (translationFor(question.translations, locale).translation
              ?.explanation ?? null)
          : null,
      };
    }),
  };
}

app.get("/api/v1/goals", async (c) => {
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  const goals = await prisma.goal.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    take: page.limit,
    skip: page.offset,
  });
  return c.json(goals);
});

app.get("/api/v1/users/me", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      emailVerifiedAt: true,
      profile: true,
      createdAt: true,
      roles: { include: { role: { select: { name: true } } } },
    },
  });
  if (!user)
    return c.json({ error: "NOT_FOUND", message: "User not found." }, 404);
  return c.json({
    ...user,
    roles: user.roles.map((item) => item.role.name),
    canAccessAdmin: await hasPermission(userId, "content.view"),
  });
});

app.patch(
  "/api/v1/users/me",
  zValidator(
    "json",
    z.object({
      displayName: z.string().trim().min(1).max(80).optional(),
      preferredLanguage: z.enum(["am", "en"]).optional(),
      timezone: z.string().trim().min(1).max(100).optional(),
      dateOfBirth: z.string().date().nullable().optional(),
      learningPreferences: z.record(z.string(), z.json()).optional(),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const input = c.req.valid("json");
    const { dateOfBirth, ...profileInput } = input;
    return c.json(
      await prisma.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          displayName: profileInput.displayName ?? "Tikuret learner",
          preferredLanguage: profileInput.preferredLanguage ?? "am",
          timezone: profileInput.timezone ?? "Africa/Addis_Ababa",
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
          learningPreferences: profileInput.learningPreferences,
        },
        update: {
          ...profileInput,
          ...(dateOfBirth !== undefined
            ? { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }
            : {}),
        },
      }),
    );
  },
);

app.delete("/api/v1/users/me", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { status: "DELETED", deletedAt: now },
    }),
    prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
  ]);
  return c.json({ status: "deleted" });
});

app.get("/api/v1/users/me/export", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const [
    user,
    goals,
    progress,
    attempts,
    reflections,
    habits,
    focusSessions,
    consents,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        createdAt: true,
        profile: true,
      },
    }),
    prisma.userGoal.findMany({ where: { userId }, include: { goal: true } }),
    prisma.lessonProgress.findMany({ where: { userId } }),
    prisma.quizAttempt.findMany({
      where: { userId },
      include: { answers: true },
    }),
    prisma.dailyReflection.findMany({ where: { userId } }),
    prisma.habit.findMany({ where: { userId }, include: { entries: true } }),
    prisma.focusSession.findMany({
      where: { userId },
      include: { distractions: true },
    }),
    prisma.consentRecord.findMany({ where: { userId } }),
  ]);
  return c.json({
    exportedAt: new Date().toISOString(),
    user,
    goals,
    progress,
    attempts,
    reflections,
    habits,
    focusSessions,
    consents,
  });
});

app.get("/api/v1/onboarding", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  return c.json(
    await prisma.onboardingProgress.findUnique({ where: { userId } }),
  );
});

app.post(
  "/api/v1/onboarding/complete-step",
  zValidator(
    "json",
    z.object({
      step: z.string().trim().min(1).max(80),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const { step } = c.req.valid("json");
    const current = await prisma.onboardingProgress.findUnique({
      where: { userId },
    });
    const completedSteps = Array.isArray(current?.completedSteps)
      ? current.completedSteps.filter(
          (item): item is string => typeof item === "string",
        )
      : [];
    if (!completedSteps.includes(step)) completedSteps.push(step);
    return c.json(
      await prisma.onboardingProgress.upsert({
        where: { userId },
        create: { userId, currentStep: step, completedSteps },
        update: { currentStep: step, completedSteps },
      }),
    );
  },
);

app.post("/api/v1/onboarding/complete", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const now = new Date();
  return c.json(
    await prisma.onboardingProgress.upsert({
      where: { userId },
      create: {
        userId,
        currentStep: "complete",
        completedSteps: ["profile", "goals"],
        completedAt: now,
      },
      update: { currentStep: "complete", completedAt: now },
    }),
  );
});

app.get("/api/v1/consents", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.consentRecord.findMany({
      where: { userId },
      orderBy: { grantedAt: "desc" },
      take: page.limit,
      skip: page.offset,
    }),
  );
});

app.post(
  "/api/v1/consents",
  zValidator(
    "json",
    z.object({
      consentType: z.enum([
        "privacy",
        "terms",
        "sensitive_assessment",
        "guardian_assessment",
      ]),
      documentVersion: z.string().trim().min(1).max(40),
      granted: z.boolean(),
      metadata: z.record(z.string(), z.json()).optional(),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const input = c.req.valid("json");
    const now = new Date();
    if (input.consentType === "guardian_assessment" && input.granted) {
      const guardianEmail = input.metadata?.guardianEmail;
      if (
        typeof guardianEmail !== "string" ||
        !z.email().safeParse(guardianEmail).success
      ) {
        return c.json(
          {
            error: "GUARDIAN_EMAIL_REQUIRED",
            message:
              "A guardian email address is required for guardian consent.",
          },
          400,
        );
      }
      const token = await issueAuthToken(
        userId,
        "GUARDIAN_CONSENT",
        7 * 24 * 60,
      );
      await sendTransactionalEmail({
        to: guardianEmail,
        subject: "Guardian consent for Tikuret self-reflection · የአሳዳጊ ፈቃድ",
        text: [
          "A learner has asked to use Tikuret's optional attention self-reflection.",
          "The reflection is educational and is not a diagnosis.",
          "If you are the learner's parent or guardian and you consent, use this code:",
          token,
          "The code expires in 7 days. If you do not consent, no action is needed.",
        ].join("\n\n"),
      });
      const consent = await prisma.consentRecord.create({
        data: {
          userId,
          consentType: input.consentType,
          documentVersion: input.documentVersion,
          granted: false,
          metadata: { ...input.metadata, verificationPending: true },
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId: userId,
          action: "GUARDIAN_CONSENT_REQUESTED",
          resourceType: "consent",
          resourceId: consent.id,
        },
      });
      return c.json(
        {
          consent,
          status: "guardian_verification_sent",
          ...(process.env.NODE_ENV !== "production"
            ? { guardianDevToken: token }
            : {}),
        },
        202,
      );
    }
    return c.json(
      await prisma.consentRecord.create({
        data: {
          userId,
          ...input,
          grantedAt: input.granted ? now : null,
          withdrawnAt: input.granted ? null : now,
        },
      }),
      201,
    );
  },
);

app.post("/api/v1/consents/:consentType/withdraw", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const consentType = c.req.param("consentType");
  if (
    ![
      "privacy",
      "terms",
      "sensitive_assessment",
      "guardian_assessment",
    ].includes(consentType)
  ) {
    return c.json(
      { error: "INVALID_CONSENT_TYPE", message: "Unsupported consent type." },
      400,
    );
  }
  const now = new Date();
  const consent = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.consentRecord.updateMany({
      where: { userId, consentType, granted: true, withdrawnAt: null },
      data: { granted: false, withdrawnAt: now },
    });
    await transaction.auditLog.create({
      data: {
        actorId: userId,
        action: "CONSENT_WITHDRAWN",
        resourceType: "consent",
        resourceId: consentType,
      },
    });
    return updated.count;
  });
  return c.json({
    consentType,
    withdrawn: consent > 0,
    withdrawnAt: now.toISOString(),
  });
});

app.post(
  "/api/v1/auth/refresh",
  zValidator("json", z.object({ refreshToken: z.string().min(1) })),
  async (c) => {
    const { refreshToken } = c.req.valid("json");
    let payload;
    try {
      ({ payload } = await jwtVerify(refreshToken, refreshTokenSecret()));
    } catch {
      return c.json(
        {
          error: "INVALID_REFRESH_TOKEN",
          message: "Refresh token is invalid.",
        },
        401,
      );
    }
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      return c.json(
        {
          error: "INVALID_REFRESH_TOKEN",
          message: "Refresh token is invalid.",
        },
        401,
      );
    }
    const session = await prisma.session.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    const candidateHash = Buffer.from(hashToken(refreshToken));
    const storedHash = Buffer.from(session?.refreshTokenHash ?? "");
    if (
      !session ||
      candidateHash.length !== storedHash.length ||
      !timingSafeEqual(candidateHash, storedHash)
    ) {
      return c.json(
        {
          error: "INVALID_REFRESH_TOKEN",
          message: "Refresh token is invalid.",
        },
        401,
      );
    }
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return c.json(await createSession(session.userId));
  },
);

app.post("/api/v1/auth/logout", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return c.json({ status: "logged_out" });
});
app.get("/api/v1/courses", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  const courses = await prisma.course.findMany({
    where: { status: "PUBLISHED" },
    include: {
      translations: true,
      modules: {
        where: { status: "PUBLISHED" },
        orderBy: { order: "asc" },
        include: {
          translations: true,
          topics: {
            where: { topic: { status: "PUBLISHED" } },
            include: { topic: { include: { translations: true } } },
          },
          lessons: {
            where: { status: "PUBLISHED" },
            orderBy: { order: "asc" },
            include: { translations: true },
          },
        },
      },
    },
    orderBy: { order: "asc" },
    take: page.limit,
    skip: page.offset,
  });
  return c.json(
    courses.map((course) => {
      const courseContent = translationFor(course.translations, locale);
      return {
        id: course.id,
        slug: course.slug,
        order: course.order,
        ...courseContent,
        modules: course.modules.map((module) => ({
          id: module.id,
          slug: module.slug,
          order: module.order,
          estimatedDuration: module.estimatedDuration,
          topics: moduleTopicsFor(module.topics, locale),
          ...translationFor(module.translations, locale),
          lessons: module.lessons.map((lesson) => ({
            id: lesson.id,
            slug: lesson.slug,
            order: lesson.order,
            estimatedDuration: lesson.estimatedDuration,
            contentVersion: lesson.contentVersion,
            ...translationFor(lesson.translations, locale),
          })),
        })),
      };
    }),
  );
});

app.get("/api/v1/topics", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  const topics = await prisma.topic.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { order: "asc" },
    include: {
      translations: true,
      modules: {
        where: {
          module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
        },
        include: {
          module: {
            include: {
              translations: true,
              course: {
                select: {
                  id: true,
                  slug: true,
                  order: true,
                  translations: true,
                },
              },
              lessons: {
                where: { status: "PUBLISHED" },
                select: { id: true },
              },
            },
          },
        },
      },
    },
    take: page.limit,
    skip: page.offset,
  });
  return c.json(
    topics.map((topic) => ({
      id: topic.id,
      slug: topic.slug,
      order: topic.order,
      ...translationFor(topic.translations, locale),
      modules: topic.modules
        .map(({ module }) => ({
          id: module.id,
          slug: module.slug,
          order: module.order,
          estimatedDuration: module.estimatedDuration,
          lessonCount: module.lessons.length,
          course: {
            id: module.course.id,
            slug: module.course.slug,
            order: module.course.order,
            ...translationFor(module.course.translations, locale),
          },
          ...translationFor(module.translations, locale),
        }))
        .sort(
          (a, b) => a.course.order - b.course.order || a.order - b.order,
        ),
    })),
  );
});

app.get("/api/v1/courses/:id", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const course = await prisma.course.findFirst({
    where: {
      status: "PUBLISHED",
      OR: [{ id: c.req.param("id") }, { slug: c.req.param("id") }],
    },
    include: {
      translations: true,
      modules: {
        where: { status: "PUBLISHED" },
        orderBy: { order: "asc" },
        include: {
          translations: true,
          topics: {
            where: { topic: { status: "PUBLISHED" } },
            include: { topic: { include: { translations: true } } },
          },
          lessons: {
            where: { status: "PUBLISHED" },
            orderBy: { order: "asc" },
            include: { translations: true },
          },
        },
      },
    },
  });
  if (!course)
    return c.json({ error: "NOT_FOUND", message: "Course not found." }, 404);
  return c.json({
    id: course.id,
    slug: course.slug,
    ...translationFor(course.translations, locale),
    modules: course.modules.map((module) => ({
      id: module.id,
      slug: module.slug,
      order: module.order,
      estimatedDuration: module.estimatedDuration,
      topics: moduleTopicsFor(module.topics, locale),
      ...translationFor(module.translations, locale),
      lessons: module.lessons.map((lesson) => ({
        id: lesson.id,
        slug: lesson.slug,
        order: lesson.order,
        estimatedDuration: lesson.estimatedDuration,
        contentVersion: lesson.contentVersion,
        ...translationFor(lesson.translations, locale),
      })),
    })),
  });
});

app.get("/api/v1/modules", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  const modules = await prisma.learningModule.findMany({
    where: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
    orderBy: [{ course: { order: "asc" } }, { order: "asc" }],
    take: page.limit,
    skip: page.offset,
    include: {
      translations: true,
      topics: {
        where: { topic: { status: "PUBLISHED" } },
        include: { topic: { include: { translations: true } } },
      },
      lessons: {
        where: { status: "PUBLISHED" },
        orderBy: { order: "asc" },
        include: { translations: true },
      },
    },
  });
  return c.json(
    modules.map((module) => ({
      id: module.id,
      slug: module.slug,
      order: module.order,
      estimatedDuration: module.estimatedDuration,
      topics: moduleTopicsFor(module.topics, locale),
      ...translationFor(module.translations, locale),
      lessons: module.lessons.map((lesson) => ({
        id: lesson.id,
        slug: lesson.slug,
        order: lesson.order,
        estimatedDuration: lesson.estimatedDuration,
        ...translationFor(lesson.translations, locale),
      })),
    })),
  );
});

app.get("/api/v1/modules/:id", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const requested = c.req.param("id").trim();
  const publishedModuleWhere = {
    status: "PUBLISHED" as const,
    course: { status: "PUBLISHED" as const },
  };
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      requested,
    );
  let moduleId = isUuid
    ? (
        await prisma.learningModule.findFirst({
          where: { id: requested, ...publishedModuleWhere },
          select: { id: true },
        })
      )?.id
    : undefined;
  if (!moduleId) {
    moduleId = (
      await prisma.learningModule.findFirst({
        where: { slug: requested, ...publishedModuleWhere },
        select: { id: true },
      })
    )?.id;
  }
  if (!moduleId) {
    const requestedSlug = moduleUrlSlug(requested);
    if (requestedSlug) {
      const candidates = await prisma.learningModule.findMany({
        where: publishedModuleWhere,
        orderBy: { order: "asc" },
        select: {
          id: true,
          slug: true,
          translations: { select: { locale: true, title: true } },
        },
      });
      moduleId = candidates.find((candidate) => {
        const englishTitle = candidate.translations.find(
          (translation) => translation.locale === "en",
        )?.title;
        const readableSlugs = [
          englishTitle,
          ...candidate.translations.map((translation) => translation.title),
          candidate.slug,
        ].map((value) => moduleUrlSlug(value));
        return readableSlugs.includes(requestedSlug);
      })?.id;
    }
  }
  const module = moduleId
    ? await prisma.learningModule.findFirst({
    where: { id: moduleId },
    include: {
      translations: true,
      topics: {
        where: { topic: { status: "PUBLISHED" } },
        include: { topic: { include: { translations: true } } },
      },
      lessons: {
        where: { status: "PUBLISHED" },
        orderBy: { order: "asc" },
        include: {
          translations: true,
          quizzes: {
            where: { status: "PUBLISHED" },
            select: { id: true, lessonId: true },
          },
        },
      },
    },
  })
    : null;
  if (!module)
    return c.json({ error: "NOT_FOUND", message: "Module not found." }, 404);
  const userId = await authenticate(c);
  const progress = userId
    ? await prisma.lessonProgress.findMany({
        where: {
          userId,
          lessonId: { in: module.lessons.map((lesson) => lesson.id) },
        },
        select: {
          lessonId: true,
          status: true,
          lastPosition: true,
          completedStages: true,
        },
      })
    : [];
  const progressByLesson = new Map(
    progress.map((item) => [item.lessonId, item]),
  );
  const publishedLessonIds = new Set(
    module.lessons.map((lesson) => lesson.id),
  );
  const publishedQuizLessons = new Map(
    module.lessons.flatMap((lesson) =>
      lesson.quizzes.map((quiz) => [quiz.id, quiz.lessonId] as const),
    ),
  );
  const cardFlow = Array.isArray(module.cardFlow)
    ? module.cardFlow.flatMap((rawCard, index) => {
        const parsedCard = moduleFlowCardSchema.safeParse(rawCard);
        if (!parsedCard.success) return [];
        const card = parsedCard.data;
        if (
          card.type === "LESSON" &&
          (!card.lessonId || !publishedLessonIds.has(card.lessonId))
        )
          return [];
        if (card.type === "QUIZ" && (!card.quizId || !publishedQuizLessons.has(card.quizId)))
          return [];
        const resolved = resolveModuleCardContent(card, locale);
        return [
          {
            id: card.id,
            type: card.type,
            order: index + 1,
            title: resolved.title,
            description: resolved.description,
            contentLocale: resolved.contentLocale,
            translationFallback: resolved.translationFallback,
            ...(card.lessonId ? { lessonId: card.lessonId } : {}),
            ...(card.quizId
              ? {
                  quizId: card.quizId,
                  lessonId: publishedQuizLessons.get(card.quizId),
                }
              : {}),
          },
        ];
      })
    : [];
  return c.json({
    id: module.id,
    slug: module.slug,
    order: module.order,
    estimatedDuration: module.estimatedDuration,
    cardFlow,
    topics: moduleTopicsFor(module.topics, locale),
    ...translationFor(module.translations, locale),
    lessons: module.lessons.map((lesson) => ({
      id: lesson.id,
      slug: lesson.slug,
      order: lesson.order,
      estimatedDuration: lesson.estimatedDuration,
      ...translationFor(lesson.translations, locale),
      hasQuiz: lesson.quizzes.length > 0,
      progress: progressByLesson.has(lesson.id)
        ? {
            ...progressByLesson.get(lesson.id)!,
            completedStages:
              progressByLesson.get(lesson.id)!.status === "COMPLETED"
                ? getLessonStages(lesson.quizzes.length > 0)
                : progressByLesson.get(lesson.id)!.completedStages,
          }
        : null,
    })),
  });
});

const publishedLessonWhere = {
  status: "PUBLISHED" as const,
  module: { status: "PUBLISHED" as const, course: { status: "PUBLISHED" as const } },
};

// Lessons can be addressed by UUID, database slug, or a readable name built
// from the lesson title, for example "improve_time_awareness".
async function resolveLessonId(requestedPath: string): Promise<string | null> {
  const requested = requestedPath.trim();
  if (!requested) return null;
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      requested,
    );
  if (isUuid) {
    const byId = await prisma.lesson.findFirst({
      where: { id: requested, ...publishedLessonWhere },
      select: { id: true },
    });
    if (byId) return byId.id;
  }
  const bySlug = await prisma.lesson.findFirst({
    where: { slug: requested, ...publishedLessonWhere },
    select: { id: true },
  });
  if (bySlug) return bySlug.id;
  const readable = lessonUrlSlug(requested);
  if (!readable) return null;
  const candidates = await prisma.lesson.findMany({
    where: publishedLessonWhere,
    orderBy: { order: "asc" },
    select: {
      id: true,
      slug: true,
      translations: { select: { locale: true, title: true } },
    },
  });
  return (
    candidates.find((candidate) => {
      const englishTitle = candidate.translations.find(
        (translation) => translation.locale === "en",
      )?.title;
      return [
        englishTitle,
        ...candidate.translations.map((translation) => translation.title),
        candidate.slug,
      ]
        .map((value) => lessonUrlSlug(value))
        .includes(readable);
    })?.id ?? null
  );
}

app.get("/api/v1/lessons/:id", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const lessonId = await resolveLessonId(c.req.param("id"));
  const lesson = lessonId
    ? await prisma.lesson.findFirst({
        where: { id: lessonId },
        include: {
          translations: true,
          module: { select: { id: true, slug: true, translations: true } },
        },
      })
    : null;
  if (!lesson)
    return c.json({ error: "NOT_FOUND", message: "Lesson not found." }, 404);
  const userId = await authenticate(c);
  const [progress, bookmark, contentBookmarks] = userId
    ? await Promise.all([
        prisma.lessonProgress.findUnique({
          where: { userId_lessonId: { userId, lessonId: lesson.id } },
        }),
        prisma.lessonBookmark.findUnique({
          where: { userId_lessonId: { userId, lessonId: lesson.id } },
        }),
        prisma.lessonContentBookmark.findMany({
          where: { userId, lessonId: lesson.id },
          select: { contentType: true },
        }),
      ])
    : [null, null, [] as Array<{ contentType: string }>];
  const savedContentTypes = new Set(
    contentBookmarks.map((item) => item.contentType),
  );
  return c.json({
    id: lesson.id,
    slug: lesson.slug,
    order: lesson.order,
    estimatedDuration: lesson.estimatedDuration,
    contentVersion: lesson.contentVersion,
    ...translationFor(lesson.translations, locale),
    module: {
      id: lesson.module.id,
      slug: lesson.module.slug,
      ...translationFor(lesson.module.translations, locale),
    },
    progress,
    bookmarked: Boolean(bookmark),
    contentBookmarks: {
      TAKEAWAY: savedContentTypes.has("TAKEAWAY"),
      BRAIN_HACK: savedContentTypes.has("BRAIN_HACK"),
      REFLECTION: savedContentTypes.has("REFLECTION"),
    },
  });
});

app.get("/api/v1/lessons/:id/content", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const lessonId = await resolveLessonId(c.req.param("id"));
  const lesson = lessonId
    ? await prisma.lesson.findFirst({
        where: { id: lessonId },
        include: { translations: true },
      })
    : null;
  if (!lesson)
    return c.json({ error: "NOT_FOUND", message: "Lesson not found." }, 404);
  return c.json({
    id: lesson.id,
    contentVersion: lesson.contentVersion,
    ...translationFor(lesson.translations, locale),
  });
});

app.get("/api/v1/lessons/:id/quiz", async (c) => {
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const lessonId = await resolveLessonId(c.req.param("id"));
  const quiz = lessonId
    ? await prisma.quiz.findFirst({
    where: {
      status: "PUBLISHED",
      lessonId,
    },
    orderBy: { version: "desc" },
    include: {
      questions: {
        orderBy: { order: "asc" },
        include: {
          translations: true,
          options: {
            include: { translations: true },
            orderBy: { order: "asc" },
          },
        },
      },
    },
  })
    : null;
  if (!quiz)
    return c.json(
      {
        error: "NOT_FOUND",
        message: "No published knowledge check for this lesson.",
      },
      404,
    );
  return c.json(quizPayload(quiz, locale, null, false));
});

app.post("/api/v1/quizzes/:id/attempts", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const quiz = await prisma.quiz.findFirst({
    where: {
      id: c.req.param("id"),
      status: "PUBLISHED",
      lesson: {
        status: "PUBLISHED",
        module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
      },
    },
    orderBy: { version: "desc" },
    include: {
      questions: { select: { id: true, order: true } },
      lesson: { select: { id: true, moduleId: true, order: true } },
    },
  });
  if (!quiz)
    return c.json(
      { error: "NOT_FOUND", message: "Published quiz not found." },
      404,
    );
  const [progress, earlierIncompleteLesson] = await Promise.all([
    prisma.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId: quiz.lesson.id } },
    }),
    prisma.lesson.findFirst({
      where: {
        moduleId: quiz.lesson.moduleId,
        status: "PUBLISHED",
        order: { lt: quiz.lesson.order },
        progress: { none: { userId, status: "COMPLETED" } },
      },
      select: { id: true },
    }),
  ]);
  const completedStages =
    progress?.status === "COMPLETED"
      ? getLessonStages(true)
      : (progress?.completedStages ?? []);
  if (
    earlierIncompleteLesson ||
    !isLessonStageUnlocked("quiz", completedStages, true)
  ) {
    return c.json(
      {
        error: "STAGE_LOCKED",
        message:
          "Complete the previous lesson cards before starting the knowledge check.",
      },
      409,
    );
  }
  if (quiz.maxAttempts !== null) {
    const attemptCount = await prisma.quizAttempt.count({
      where: { userId, quizId: quiz.id },
    });
    if (attemptCount >= quiz.maxAttempts) {
      return c.json(
        {
          error: "ATTEMPTS_EXHAUSTED",
          message: "No attempts remain for this knowledge check.",
        },
        409,
      );
    }
  }
  const configuration = parseQuizConfiguration(quiz.configuration);
  const questionIds = quiz.questions
    .slice()
    .sort((left, right) => left.order - right.order)
    .map((question) => question.id);
  const questionOrder = configuration.randomizeQuestions
    ? shuffle(questionIds)
    : questionIds;
  const attempt = await prisma.quizAttempt.create({
    data: {
      userId,
      quizId: quiz.id,
      quizVersion: quiz.version,
      status: "IN_PROGRESS",
      questionOrder,
    },
  });
  return c.json({ ...attempt, configuration }, 201);
});

app.get("/api/v1/quiz-attempts/:id", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: c.req.param("id"), userId },
    include: {
      quiz: {
        include: {
          questions: {
            orderBy: { order: "asc" },
            include: {
              translations: true,
              options: {
                include: { translations: true },
                orderBy: { order: "asc" },
              },
            },
          },
        },
      },
      answers: { select: { questionId: true } },
    },
  });
  if (!attempt)
    return c.json(
      { error: "NOT_FOUND", message: "Quiz attempt not found." },
      404,
    );
  return c.json({
    ...quizPayload(attempt.quiz, locale, attempt.questionOrder, false),
    attemptId: attempt.id,
    status: attempt.status,
    answeredQuestionIds: attempt.answers.map((answer) => answer.questionId),
  });
});

app.post(
  "/api/v1/quiz-attempts/:id/answers",
  zValidator("json", quizAnswerInput),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const attempt = await prisma.quizAttempt.findFirst({
      where: { id: c.req.param("id"), userId, status: "IN_PROGRESS" },
      include: {
        quiz: {
          include: {
            questions: {
              include: {
                translations: true,
                options: { include: { translations: true } },
              },
            },
          },
        },
      },
    });
    if (!attempt)
      return c.json(
        { error: "NOT_FOUND", message: "Active quiz attempt not found." },
        404,
      );
    const { answers } = c.req.valid("json");
    if (
      new Set(answers.map((answer) => answer.questionId)).size !==
      answers.length
    ) {
      return c.json(
        {
          error: "DUPLICATE_ANSWERS",
          message: "Each question may be answered once per submission.",
        },
        400,
      );
    }
    const questionById = new Map(
      attempt.quiz.questions.map((question) => [question.id, question]),
    );
    const gradedAnswers: Array<{
      questionId: string;
      selectedOptions: string[];
      isCorrect: boolean;
      pointsAwarded: number;
    }> = [];
    for (const answer of answers) {
      const question = questionById.get(answer.questionId);
      if (!question) {
        return c.json(
          {
            error: "INVALID_QUESTION",
            message: "An answer does not belong to this quiz.",
          },
          400,
        );
      }
      if (question.questionType === "SELF_CHECK" && !answer.selfAssessment) {
        return c.json(
          {
            error: "INVALID_ANSWER",
            message: "Choose whether you understood this self-check question.",
          },
          400,
        );
      }
      if (
        question.questionType !== "SELF_CHECK" &&
        !answer.selectedOptionIds?.length
      ) {
        return c.json(
          {
            error: "INVALID_ANSWER",
            message: "Select an answer option before saving.",
          },
          400,
        );
      }
      const graded = gradeQuizAnswer(
        quizQuestionRecords([question])[0],
        answer,
      );
      if (!graded.valid) {
        return c.json({ error: "INVALID_ANSWER", message: graded.reason }, 400);
      }
      const selectedOptions =
        question.questionType === "SELF_CHECK"
          ? [answer.selfAssessment ?? "review"]
          : graded.graded.selectedOptionIds;
      gradedAnswers.push({
        questionId: question.id,
        selectedOptions,
        isCorrect: graded.graded.isCorrect,
        pointsAwarded: graded.graded.pointsAwarded,
      });
    }

    await prisma.$transaction(
      gradedAnswers.map((answer) =>
        prisma.quizAnswer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: answer.questionId,
            },
          },
          create: {
            attemptId: attempt.id,
            questionId: answer.questionId,
            selectedOptions: answer.selectedOptions,
            isCorrect: answer.isCorrect,
            pointsAwarded: answer.pointsAwarded,
          },
          update: {
            selectedOptions: answer.selectedOptions,
            isCorrect: answer.isCorrect,
            pointsAwarded: answer.pointsAwarded,
          },
        }),
      ),
    );

    const configuration = parseQuizConfiguration(attempt.quiz.configuration);
    return c.json({
      attemptId: attempt.id,
      saved: gradedAnswers.length,
      feedback: gradedAnswers.map((answer) => {
        const question = questionById.get(answer.questionId);
        return {
          questionId: answer.questionId,
          isCorrect: answer.isCorrect,
          pointsAwarded: answer.pointsAwarded,
          explanation:
            configuration.showExplanations && question
              ? (translationFor(question.translations, "am").translation
                  ?.explanation ?? null)
              : null,
          correctOptionIds:
            question && question.questionType !== "SELF_CHECK"
              ? question.options
                  .filter((option) => option.isCorrect)
                  .map((option) => option.id)
              : [],
        };
      }),
    });
  },
);

app.post("/api/v1/quiz-attempts/:id/submit", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: c.req.param("id"), userId, status: "IN_PROGRESS" },
    include: {
      quiz: {
        include: {
          questions: {
            orderBy: { order: "asc" },
            include: {
              translations: true,
              options: {
                include: { translations: true },
                orderBy: { order: "asc" },
              },
            },
          },
        },
      },
      answers: true,
    },
  });
  if (!attempt)
    return c.json(
      { error: "NOT_FOUND", message: "Active quiz attempt not found." },
      404,
    );
  if (attempt.answers.length !== attempt.quiz.questions.length) {
    return c.json(
      {
        error: "ANSWERS_INCOMPLETE",
        message: "Answer every knowledge-check question before submitting.",
      },
      400,
    );
  }
  const answersByQuestion = new Map(
    attempt.answers.map((answer) => [answer.questionId, answer]),
  );
  const answerInputs = attempt.quiz.questions.map((question) => {
    const stored = answersByQuestion.get(question.id);
    return storedQuizAnswer(question, stored?.selectedOptions);
  });
  const graded = gradeQuiz(
    quizQuestionRecords(attempt.quiz.questions),
    answerInputs,
    attempt.quiz.passingScore,
  );
  if (!graded.ok) {
    return c.json({ error: "INVALID_ANSWER", message: graded.reason }, 400);
  }
  const now = new Date();
  const stageResult = await prisma.$transaction(async (transaction) => {
    await transaction.quizAttempt.update({
      where: { id: attempt.id },
      data: {
        status: "COMPLETED",
        score: graded.grade.score,
        completedAt: now,
      },
    });
    await transaction.userActivity.create({
      data: {
        userId,
        activityType: "QUIZ_COMPLETED",
        entityId: attempt.quizId,
        metadata: {
          score: graded.grade.score,
          passed: graded.grade.passed,
          quizVersion: attempt.quizVersion,
        },
      },
    });
    return completeLessonStage(
      transaction,
      userId,
      attempt.quiz.lessonId,
      "quiz",
      now,
    );
  });
  if (!stageResult.ok) {
    return c.json(
      {
        error: stageResult.error,
        message: stageResult.message,
      },
      stageResult.status,
    );
  }
  return c.json(
    quizResultPayload(
      {
        ...attempt,
        score: graded.grade.score,
        completedAt: now,
      },
      locale,
    ),
  );
});

app.get("/api/v1/quiz-attempts/:id/results", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: c.req.param("id"), userId, status: "COMPLETED" },
    include: {
      quiz: {
        include: {
          questions: {
            orderBy: { order: "asc" },
            include: {
              translations: true,
              options: {
                include: { translations: true },
                orderBy: { order: "asc" },
              },
            },
          },
        },
      },
      answers: true,
    },
  });
  if (!attempt)
    return c.json(
      { error: "NOT_FOUND", message: "Quiz result not found." },
      404,
    );
  return c.json(quizResultPayload(attempt, locale));
});

app.post("/api/v1/progress/lessons/:id/complete", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const lessonId = c.req.param("id");
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      status: "PUBLISHED",
      module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
    },
    select: {
      id: true,
      moduleId: true,
      quizzes: { where: { status: "PUBLISHED" }, select: { id: true } },
    },
  });
  if (!lesson)
    return c.json(
      { error: "NOT_FOUND", message: "Published lesson not found." },
      404,
    );
  const now = new Date();
  await prisma.$transaction(async (transaction) => {
    await transaction.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: {
        userId,
        lessonId,
        status: "COMPLETED",
        completedStages: getLessonStages(lesson.quizzes.length > 0),
        completedAt: now,
      },
      update: {
        status: "COMPLETED",
        completedStages: getLessonStages(lesson.quizzes.length > 0),
        completedAt: now,
      },
    });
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
        completionPercentage: Math.round((completedCount / lessonCount) * 100),
        startedAt: now,
        completedAt: completedCount >= lessonCount ? now : null,
      },
      update: {
        status: completedCount >= lessonCount ? "COMPLETED" : "IN_PROGRESS",
        completionPercentage: Math.round((completedCount / lessonCount) * 100),
        completedAt: completedCount >= lessonCount ? now : null,
      },
    });
    await transaction.userActivity.create({
      data: { userId, activityType: "LESSON_COMPLETED", entityId: lessonId },
    });
  });
  return c.json({ lessonId, status: "COMPLETED" });
});

app.post("/api/v1/progress/lessons/:id/stages/:stage/complete", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const parsedStage = z.enum(lessonStageNames).safeParse(c.req.param("stage"));
  if (!parsedStage.success) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Lesson stage is invalid." },
      400,
    );
  }
  const rawBody = await c.req.json().catch(() => ({}));
  const parsedBody = z
    .object({ reflection: z.string().max(5000).optional() })
    .safeParse(rawBody);
  if (!parsedBody.success) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Reflection text is invalid." },
      400,
    );
  }
  const result = await prisma.$transaction((transaction) =>
    completeLessonStage(
      transaction,
      userId,
      c.req.param("id"),
      parsedStage.data,
      new Date(),
      parsedStage.data === "reflection" ? parsedBody.data.reflection : undefined,
    ),
  );
  if (!result.ok) {
    return c.json(
      { error: result.error, message: result.message },
      result.status,
    );
  }
  return c.json(result);
});

app.put("/api/v1/users/me/goals", zValidator("json", goalsInput), async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const { goals } = c.req.valid("json");
  const activeGoals = await prisma.goal.findMany({
    where: { id: { in: goals.map((goal) => goal.goalId) }, isActive: true },
    select: { id: true, key: true },
  });
  if (activeGoals.length !== goals.length) {
    return c.json(
      {
        error: "INVALID_GOALS",
        message: "One or more selected goals are unavailable.",
      },
      400,
    );
  }
  await prisma.$transaction(async (transaction) => {
    await transaction.userGoal.deleteMany({ where: { userId } });
    await transaction.userGoal.createMany({
      data: goals.map((goal) => ({ userId, ...goal })),
    });
    const modules = await transaction.learningModule.findMany({
      where: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
      include: { translations: true },
    });
    await transaction.recommendation.updateMany({
      where: { userId, status: "ACTIVE" },
      data: { status: "REPLACED" },
    });
    const recommendations = new Map<
      string,
      { reason: string; priority: number }
    >();
    for (const goal of goals) {
      const key = activeGoals.find((item) => item.id === goal.goalId)?.key;
      const moduleNumbers: Record<string, number[]> = {
        focus: [1, 2],
        time: [3, 5],
        learning: [2, 3],
        career: [3],
        relationships: [6],
        financial: [3, 5],
        emotional: [4],
        confidence: [7],
        health: [5],
      };
      for (const moduleNumber of moduleNumbers[key ?? ""] ?? []) {
        const module = modules.find(
          (item) => item.slug === `module-${moduleNumber}`,
        );
        if (!module) continue;
        const title =
          translationFor(module.translations, "am").translation?.title ??
          "የትምህርት ሞጁል";
        const value = recommendations.get(module.id);
        recommendations.set(module.id, {
          reason: value?.reason ?? `ይህ ሞጁል ${title} ከመረጡት ግብ ጋር ይዛመዳል።`,
          priority: Math.max(value?.priority ?? 0, 4 - goal.priority),
        });
      }
    }
    for (const [moduleId, recommendation] of recommendations) {
      await transaction.recommendation.upsert({
        where: {
          userId_targetType_targetId: {
            userId,
            targetType: "module",
            targetId: moduleId,
          },
        },
        create: {
          userId,
          targetType: "module",
          targetId: moduleId,
          ...recommendation,
        },
        update: { ...recommendation, status: "ACTIVE" },
      });
    }
  });
  return c.json(
    await prisma.userGoal.findMany({
      where: { userId },
      include: { goal: true },
      orderBy: { priority: "asc" },
    }),
  );
});

app.get("/api/v1/users/me/goals", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  return c.json(
    await prisma.userGoal.findMany({
      where: { userId },
      include: { goal: true },
      orderBy: { priority: "asc" },
    }),
  );
});

app.get("/api/v1/recommendations", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const page = readPagination(c, { defaultLimit: 20, maxLimit: 100 });
  if (page instanceof Response) return page;
  const rows = await prisma.recommendation.findMany({
    where: { userId, status: "ACTIVE", targetType: "module" },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    take: page.limit,
    skip: page.offset,
  });
  const modules = await prisma.learningModule.findMany({
    where: { id: { in: rows.map((row) => row.targetId) }, status: "PUBLISHED" },
    include: { translations: true },
  });
  return c.json(
    rows.flatMap((recommendation) => {
      const module = modules.find(
        (item) => item.id === recommendation.targetId,
      );
      return module
        ? [
            {
              id: recommendation.id,
              reason: recommendation.reason,
              priority: recommendation.priority,
              module: {
                id: module.id,
                slug: module.slug,
                ...translationFor(module.translations, "am"),
              },
            },
          ]
        : [];
    }),
  );
});

app.get("/api/v1/progress", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const queryLocale = c.req.query("locale");
  const [profile, lessonsCompleted, modules, focusSessions, quizAttempts, activity] =
    await Promise.all([
      queryLocale
        ? Promise.resolve(null)
        : prisma.userProfile.findUnique({
            where: { userId },
            select: { preferredLanguage: true },
          }),
      prisma.lessonProgress.count({ where: { userId, status: "COMPLETED" } }),
      prisma.moduleProgress.findMany({
        where: { userId },
        include: { module: { include: { translations: true } } },
        orderBy: { module: { order: "asc" } },
      }),
      prisma.focusSession.count({ where: { userId, status: "COMPLETED" } }),
      prisma.quizAttempt.findMany({
        where: { userId, status: "COMPLETED" },
        select: { score: true },
      }),
      prisma.userActivity.findMany({
        where: {
          userId,
          occurredAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        orderBy: { occurredAt: "desc" },
        select: { activityType: true, occurredAt: true },
      }),
    ]);
  return c.json({
    lessonsCompleted,
    modulesCompleted: modules.filter((item) => item.status === "COMPLETED")
      .length,
    focusSessions,
    quizAttempts: quizAttempts.length,
    averageQuizScore: quizAttempts.length
      ? Math.round(
          quizAttempts.reduce((sum, item) => sum + (item.score ?? 0), 0) /
            quizAttempts.length,
        )
      : null,
    modules: modules.map((item) => ({
      ...translationFor(
        item.module.translations,
        queryLocale
          ? normalizeLocale(queryLocale)
          : normalizeLocale(profile?.preferredLanguage),
      ),
      status: item.status,
      completionPercentage: item.completionPercentage,
    })),
    weeklyActivity: activity,
  });
});

app.get("/api/v1/home", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const queryLocale = c.req.query("locale");
  const [profile, nextLesson, recommendations, progress] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.lesson.findFirst({
      where: {
        status: "PUBLISHED",
        module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
        progress: { none: { userId, status: "COMPLETED" } },
      },
      orderBy: [{ module: { order: "asc" } }, { order: "asc" }],
      include: {
        translations: true,
        module: { include: { translations: true } },
        progress: {
          where: { userId },
          select: { status: true, completedStages: true },
        },
        quizzes: { where: { status: "PUBLISHED" }, select: { id: true } },
      },
    }),
    prisma.recommendation.findMany({
      where: { userId, status: "ACTIVE", targetType: "module" },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
    prisma.lessonProgress.count({ where: { userId, status: "COMPLETED" } }),
  ]);
  const locale = queryLocale
    ? normalizeLocale(queryLocale)
    : normalizeLocale(profile?.preferredLanguage);
  const recommendedModules = recommendations.length
    ? await prisma.learningModule.findMany({
        where: {
          id: { in: recommendations.map((item) => item.targetId) },
          status: "PUBLISHED",
        },
        include: { translations: true },
      })
    : [];
  const localizedReasons = recommendations.length
    ? await localizedRecommendationReasons(userId, locale)
    : new Map<string, string>();
  return c.json({
    greetingName: profile?.displayName ?? null,
    completedLessons: progress,
    continueLesson: nextLesson
      ? {
          id: nextLesson.id,
          slug: nextLesson.slug,
          ...translationFor(nextLesson.translations, locale),
          module: translationFor(nextLesson.module.translations, locale),
          nextStage:
            nextLessonStage(
              nextLesson.progress[0]?.status === "COMPLETED"
                ? getLessonStages(nextLesson.quizzes.length > 0)
                : (nextLesson.progress[0]?.completedStages ?? []),
              nextLesson.quizzes.length > 0,
            ) ?? "reading",
        }
      : null,
    recommendations: recommendations.flatMap((recommendation) => {
      const module = recommendedModules.find(
        (item) => item.id === recommendation.targetId,
      );
      return module
        ? [
            {
              reason:
                localizedReasons.get(recommendation.targetId) ??
                recommendation.reason,
              module: {
                id: module.id,
                slug: module.slug,
                ...translationFor(module.translations, locale),
              },
            },
          ]
        : [];
    }),
  });
});

app.patch(
  "/api/v1/progress/lessons/:id",
  zValidator(
    "json",
    z.object({
      lastPosition: z.number().int().min(0).max(10_000_000),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const lessonId = c.req.param("id");
    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, status: "PUBLISHED" },
      select: { id: true },
    });
    if (!lesson)
      return c.json(
        { error: "NOT_FOUND", message: "Published lesson not found." },
        404,
      );
    const { lastPosition } = c.req.valid("json");
    return c.json(
      await prisma.lessonProgress.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId, status: "IN_PROGRESS", lastPosition },
        update: { status: "IN_PROGRESS", lastPosition },
      }),
    );
  },
);

app.put("/api/v1/lessons/:id/bookmark", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const lessonId = c.req.param("id");
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!lesson)
    return c.json(
      { error: "NOT_FOUND", message: "Published lesson not found." },
      404,
    );
  return c.json(
    await prisma.lessonBookmark.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: { userId, lessonId },
      update: {},
    }),
    201,
  );
});

app.delete("/api/v1/lessons/:id/bookmark", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  await prisma.lessonBookmark.deleteMany({
    where: { userId, lessonId: c.req.param("id") },
  });
  return c.json({ status: "removed" });
});

const contentBookmarkTypes = ["TAKEAWAY", "BRAIN_HACK", "REFLECTION"] as const;
const contentBookmarkTypeSchema = z.enum(contentBookmarkTypes);
type LessonContentBlock = { type?: unknown; text?: unknown };

function lessonBlocks(value: unknown): LessonContentBlock[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is LessonContentBlock =>
          typeof item === "object" && item !== null,
      )
    : [];
}

function blocksText(value: unknown, types: string[]) {
  return lessonBlocks(value)
    .filter((block) => typeof block.type === "string" && types.includes(block.type))
    .flatMap((block) => (typeof block.text === "string" ? [block.text] : []))
    .join("\n\n");
}

app.put("/api/v1/lessons/:id/content-bookmarks/:type", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const parsedType = contentBookmarkTypeSchema.safeParse(c.req.param("type"));
  if (!parsedType.success) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Bookmark type is invalid." },
      400,
    );
  }
  const lesson = await prisma.lesson.findFirst({
    where: {
      OR: [{ id: c.req.param("id") }, { slug: c.req.param("id") }],
      status: "PUBLISHED",
    },
    select: { id: true },
  });
  if (!lesson)
    return c.json(
      { error: "NOT_FOUND", message: "Published lesson not found." },
      404,
    );
  const contentType = parsedType.data;
  await prisma.lessonContentBookmark.upsert({
    where: {
      userId_lessonId_contentType: {
        userId,
        lessonId: lesson.id,
        contentType,
      },
    },
    create: { userId, lessonId: lesson.id, contentType },
    update: {},
  });
  return c.json({ contentType, bookmarked: true }, 201);
});

app.delete("/api/v1/lessons/:id/content-bookmarks/:type", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const parsedType = contentBookmarkTypeSchema.safeParse(c.req.param("type"));
  if (!parsedType.success) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Bookmark type is invalid." },
      400,
    );
  }
  await prisma.lessonContentBookmark.deleteMany({
    where: {
      userId,
      contentType: parsedType.data,
      lesson: {
        OR: [{ id: c.req.param("id") }, { slug: c.req.param("id") }],
      },
    },
  });
  return c.json({ contentType: parsedType.data, bookmarked: false });
});

app.get("/api/v1/library", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const { locale } = localeQuery.parse({ locale: c.req.query("locale") });
  const [bookmarks, lessonBookmarks] = await Promise.all([
    prisma.lessonContentBookmark.findMany({
      where: {
        userId,
        lesson: {
          status: "PUBLISHED",
          module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
        },
      },
      include: { lesson: { include: { translations: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.lessonBookmark.findMany({
      where: {
        userId,
        lesson: {
          status: "PUBLISHED",
          module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
        },
      },
      include: { lesson: { include: { translations: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const lessonItems = lessonBookmarks.flatMap((bookmark) => {
    const translation = translationFor(
      bookmark.lesson.translations,
      locale,
    ).translation;
    if (!translation) return [];
    return [
      {
        id: bookmark.id,
        type: "LESSON" as const,
        lessonId: bookmark.lesson.id,
        lessonSlug: bookmark.lesson.slug,
        lessonTitle: translation.title,
        content: translation.introduction?.trim() ?? "",
        stage: "reading" as const,
        createdAt: bookmark.createdAt,
      },
    ];
  });
  const contentItems = bookmarks.flatMap((bookmark) => {
    const translation = translationFor(
      bookmark.lesson.translations,
      locale,
    ).translation;
    if (!translation) return [];
    let content = "";
    if (bookmark.contentType === "TAKEAWAY") {
      content =
        translation.keyTakeaway?.trim() ||
        blocksText(translation.contentBlocks, ["takeaway"]);
    } else if (bookmark.contentType === "BRAIN_HACK") {
      content = blocksText(translation.contentBlocks, ["exercise"]);
    } else if (bookmark.contentType === "REFLECTION") {
      content = blocksText(translation.contentBlocks, ["reflection"]);
    }
    if (!content) return [];
    return [
      {
        id: bookmark.id,
        type: bookmark.contentType,
        lessonId: bookmark.lesson.id,
        lessonSlug: bookmark.lesson.slug,
        lessonTitle: translation.title,
        content,
        stage:
          bookmark.contentType === "TAKEAWAY"
            ? "takeaway"
            : bookmark.contentType === "REFLECTION"
              ? "reflection"
              : "reading",
        createdAt: bookmark.createdAt,
      },
    ];
  });
  const items = [...lessonItems, ...contentItems].sort(
    (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );
  return c.json({ items });
});

app.post(
  "/api/v1/focus-sessions",
  zValidator("json", focusCreateInput),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const input = c.req.valid("json");
    const now = new Date();
    const session = await prisma.focusSession.create({
      data: {
        userId,
        plannedDuration: input.plannedDuration,
        taskDescription: input.taskDescription,
        status: "IN_PROGRESS",
        startedAt: now,
        lastResumedAt: now,
      },
    });
    return c.json(session, 201);
  },
);

app.get("/api/v1/focus-sessions", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.focusSession.findMany({
      where: { userId },
      include: { distractions: { orderBy: { createdAt: "asc" } } },
      orderBy: { startedAt: "desc" },
      take: page.limit,
      skip: page.offset,
    }),
  );
});

app.patch(
  "/api/v1/focus-sessions/:id",
  zValidator("json", focusUpdateInput),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const input = c.req.valid("json");
    const session = await prisma.focusSession.findFirst({
      where: { id: c.req.param("id"), userId },
    });
    if (!session)
      return c.json(
        { error: "NOT_FOUND", message: "Focus session not found." },
        404,
      );
    if (session.status === "COMPLETED") {
      return c.json(
        {
          error: "SESSION_COMPLETED",
          message: "Completed focus sessions cannot be changed.",
        },
        409,
      );
    }

    const now = new Date();
    let elapsedSeconds = session.elapsedSeconds;
    if (session.status === "IN_PROGRESS") {
      elapsedSeconds += Math.max(
        0,
        Math.floor(
          (now.getTime() -
            (session.lastResumedAt ?? session.startedAt).getTime()) /
            1000,
        ),
      );
    }
    const updates = {
      taskDescription: input.taskDescription ?? session.taskDescription,
      elapsedSeconds,
      actualDuration: Math.floor(elapsedSeconds / 60),
      lastResumedAt: input.action === "resume" ? now : null,
      status:
        input.action === "pause"
          ? "PAUSED"
          : input.action === "resume"
            ? "IN_PROGRESS"
            : input.action === "reset"
              ? "CANCELLED"
              : "COMPLETED",
      completedAt: input.action === "complete" ? now : null,
    };
    const updated = await prisma.focusSession.update({
      where: { id: session.id },
      data: updates,
    });
    if (input.action === "complete") {
      await prisma.userActivity.create({
        data: {
          userId,
          activityType: "FOCUS_SESSION_COMPLETED",
          entityId: session.id,
        },
      });
    }
    return c.json(updated);
  },
);

app.post(
  "/api/v1/focus-sessions/:id/distractions",
  zValidator(
    "json",
    z.object({
      description: z.string().trim().min(1).max(300),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const session = await prisma.focusSession.findFirst({
      where: { id: c.req.param("id"), userId },
    });
    if (!session)
      return c.json(
        { error: "NOT_FOUND", message: "Focus session not found." },
        404,
      );
    const { description } = c.req.valid("json");
    return c.json(
      await prisma.focusDistraction.create({
        data: { focusSessionId: session.id, description },
      }),
      201,
    );
  },
);

app.get("/api/v1/reflections", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const page = readPagination(c, { defaultLimit: 60, maxLimit: 100 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.dailyReflection.findMany({
      where: { userId },
      orderBy: { reflectionDate: "desc" },
      take: page.limit,
      skip: page.offset,
    }),
  );
});

app.post(
  "/api/v1/reflections",
  zValidator("json", reflectionInput),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const input = c.req.valid("json");
    const reflectionDate = new Date(`${input.reflectionDate}T00:00:00.000Z`);
    const reflection = await prisma.dailyReflection.upsert({
      where: { userId_reflectionDate: { userId, reflectionDate } },
      create: {
        userId,
        reflectionDate,
        mood: input.mood,
        proudOf: input.proudOf,
        challenges: input.challenges,
        tomorrowIntention: input.tomorrowIntention,
      },
      update: {
        mood: input.mood,
        proudOf: input.proudOf,
        challenges: input.challenges,
        tomorrowIntention: input.tomorrowIntention,
      },
    });
    return c.json(reflection, 201);
  },
);

app.delete("/api/v1/reflections/:id", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const reflection = await prisma.dailyReflection.findFirst({
    where: { id: c.req.param("id"), userId },
    select: { id: true },
  });
  if (!reflection)
    return c.json(
      { error: "NOT_FOUND", message: "Reflection not found." },
      404,
    );
  await prisma.dailyReflection.delete({ where: { id: reflection.id } });
  return c.body(null, 204);
});

app.get("/api/v1/habits", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.habit.findMany({
      where: { userId },
      include: { entries: { orderBy: { entryDate: "desc" }, take: 30 } },
      orderBy: { createdAt: "desc" },
      take: page.limit,
      skip: page.offset,
    }),
  );
});

app.post("/api/v1/habits", zValidator("json", habitInput), async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const input = c.req.valid("json");
  return c.json(
    await prisma.habit.create({
      data: {
        userId,
        name: input.name,
        description: input.description,
        frequency: input.frequency,
      },
    }),
    201,
  );
});

app.post(
  "/api/v1/habits/:id/entries",
  zValidator(
    "json",
    z.object({
      entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      notes: z.string().trim().max(500).optional(),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const habit = await prisma.habit.findFirst({
      where: { id: c.req.param("id"), userId, status: "ACTIVE" },
    });
    if (!habit)
      return c.json(
        { error: "NOT_FOUND", message: "Active habit not found." },
        404,
      );
    const input = c.req.valid("json");
    const entryDate = new Date(`${input.entryDate}T00:00:00.000Z`);
    return c.json(
      await prisma.habitEntry.upsert({
        where: { habitId_entryDate: { habitId: habit.id, entryDate } },
        create: { habitId: habit.id, userId, entryDate, notes: input.notes },
        update: { completedAt: new Date(), notes: input.notes },
      }),
      201,
    );
  },
);

app.patch(
  "/api/v1/habits/:id",
  zValidator(
    "json",
    z.object({
      name: z.string().trim().min(1).max(100).optional(),
      description: z.string().trim().max(500).nullable().optional(),
      frequency: z
        .array(z.number().int().min(0).max(6))
        .min(1)
        .max(7)
        .optional(),
      status: z.enum(["ACTIVE", "PAUSED", "ARCHIVED"]).optional(),
    }),
  ),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId)
      return c.json(
        { error: "UNAUTHORIZED", message: "Authentication required." },
        401,
      );
    const habit = await prisma.habit.findFirst({
      where: { id: c.req.param("id"), userId },
    });
    if (!habit)
      return c.json({ error: "NOT_FOUND", message: "Habit not found." }, 404);
    return c.json(
      await prisma.habit.update({
        where: { id: habit.id },
        data: c.req.valid("json"),
      }),
    );
  },
);

app.delete("/api/v1/habits/:id", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const habit = await prisma.habit.findFirst({
    where: { id: c.req.param("id"), userId },
    select: { id: true },
  });
  if (!habit)
    return c.json({ error: "NOT_FOUND", message: "Habit not found." }, 404);
  await prisma.habit.delete({ where: { id: habit.id } });
  return c.body(null, 204);
});

app.delete("/api/v1/habits/:id/entries/:entryId", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const entry = await prisma.habitEntry.findFirst({
    where: { id: c.req.param("entryId"), habitId: c.req.param("id"), userId },
    select: { id: true },
  });
  if (!entry)
    return c.json(
      { error: "NOT_FOUND", message: "Habit check-in not found." },
      404,
    );
  await prisma.habitEntry.delete({ where: { id: entry.id } });
  return c.body(null, 204);
});

const syncInput = z.object({
  operations: z
    .array(
      z.object({
        operationId: z.string().uuid(),
        entityType: z.enum([
          "lesson_progress",
          "reflection",
          "focus_session",
          "habit_entry",
          "quiz_attempt",
        ]),
        entityId: z.string().uuid(),
        operationType: z.string().trim().min(1).max(40),
        payload: z.record(z.string(), z.json()).default({}),
        createdAt: z.string().datetime(),
      }),
    )
    .max(50),
});

const syncQuizAnswerInput = z.object({
  questionId: z.string().uuid(),
  selectedOptionIds: z.array(z.string().uuid()).max(20).optional(),
  selfAssessment: z.enum(["understood", "review"]).optional(),
});

async function validatedJson<T extends z.ZodType>(
  c: Context<{ Variables: Variables }>,
  schema: T,
): Promise<{ input: z.output<T> } | { denied: Response }> {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      denied: c.json(
        {
          error: "VALIDATION_ERROR",
          message: "Request body is invalid.",
          details: parsed.error.issues.map(({ path, message }) => ({
            path,
            message,
          })),
        },
        400,
      ),
    };
  }
  return { input: parsed.data };
}

app.get("/api/v1/admin/dashboard", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const [courses, modules, lessons, drafts, review, published] =
    await Promise.all([
      prisma.course.count(),
      prisma.learningModule.count(),
      prisma.lesson.count(),
      prisma.contentRevision.count({ where: { status: "DRAFT" } }),
      prisma.contentRevision.count({ where: { status: "IN_REVIEW" } }),
      prisma.contentRevision.count({ where: { status: "PUBLISHED" } }),
    ]);
  return c.json({
    courses,
    modules,
    lessons,
    drafts,
    pendingReview: review,
    publishedRevisions: published,
  });
});

app.get("/api/v1/admin/content/revisions", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const status = c.req.query("status");
  const parsedStatus = z
    .enum(["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"])
    .safeParse(status);
  if (status && !parsedStatus.success) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Invalid revision status." },
      400,
    );
  }
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.contentRevision.findMany({
      where:
        status && parsedStatus.success
          ? { status: parsedStatus.data }
          : undefined,
      orderBy: { updatedAt: "desc" },
      take: page.limit,
      skip: page.offset,
      include: {
        author: {
          select: { email: true, profile: { select: { displayName: true } } },
        },
      },
    }),
  );
});

app.get("/api/v1/admin/courses", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.course.findMany({
      orderBy: { order: "asc" },
      take: page.limit,
      skip: page.offset,
      include: {
        translations: true,
        modules: {
          orderBy: { order: "asc" },
          include: {
            translations: true,
            lessons: {
              orderBy: { order: "asc" },
              include: { translations: true },
            },
          },
        },
      },
    }),
  );
});

app.get("/api/v1/admin/topics", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.topic.findMany({
      orderBy: [{ order: "asc" }, { slug: "asc" }],
      take: page.limit,
      skip: page.offset,
      include: {
        translations: true,
        _count: { select: { modules: true } },
      },
    }),
  );
});

const topicInput = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/),
    order: z.number().int().min(0).max(10000),
    translations: z
      .array(
        z.object({
          locale: z.enum(["am", "en"]),
          title: z.string().trim().min(1).max(120),
        }),
      )
      .min(1)
      .max(2),
  })
  .superRefine(({ translations }, context) => {
    if (new Set(translations.map((item) => item.locale)).size !== translations.length) {
      context.addIssue({
        code: "custom",
        message: "A locale may only be entered once per topic.",
        path: ["translations"],
      });
    }
  });

app.post("/api/v1/admin/topics", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, topicInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const existing = await prisma.topic.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
  if (existing)
    return c.json(
      {
        error: "SLUG_IN_USE",
        message: "Another topic already uses that slug.",
      },
      409,
    );
  const topic = await prisma.$transaction(async (transaction) => {
    const created = await transaction.topic.create({
      data: {
        slug: input.slug,
        order: input.order,
        status: "PUBLISHED",
        translations: {
          create: input.translations.map((translation) => ({
            locale: translation.locale,
            title: translation.title,
          })),
        },
      },
      include: {
        translations: true,
        _count: { select: { modules: true } },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "TOPIC_CREATED",
        resourceType: "topic",
        resourceId: created.id,
      },
    });
    return created;
  });
  return c.json(topic, 201);
});

app.patch("/api/v1/admin/topics/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, topicInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const topic = await prisma.topic.findUnique({
    where: { id: c.req.param("id") },
    select: { id: true },
  });
  if (!topic)
    return c.json({ error: "NOT_FOUND", message: "Topic not found." }, 404);
  const conflict = await prisma.topic.findFirst({
    where: { slug: input.slug, id: { not: topic.id } },
    select: { id: true },
  });
  if (conflict)
    return c.json(
      {
        error: "SLUG_IN_USE",
        message: "Another topic already uses that slug.",
      },
      409,
    );
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.topicTranslation.deleteMany({
      where: { topicId: topic.id },
    });
    const saved = await transaction.topic.update({
      where: { id: topic.id },
      data: {
        slug: input.slug,
        order: input.order,
        translations: {
          create: input.translations.map((translation) => ({
            locale: translation.locale,
            title: translation.title,
          })),
        },
      },
      include: {
        translations: true,
        _count: { select: { modules: true } },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "TOPIC_UPDATED",
        resourceType: "topic",
        resourceId: topic.id,
      },
    });
    return saved;
  });
  return c.json(updated);
});

app.patch("/api/v1/admin/topics/:id/settings", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(
    c,
    z.object({
      status: z.enum(["PUBLISHED", "ARCHIVED"]),
    }),
  );
  if ("denied" in body) return body.denied;
  const topic = await prisma.topic.findUnique({
    where: { id: c.req.param("id") },
    select: { id: true },
  });
  if (!topic)
    return c.json({ error: "NOT_FOUND", message: "Topic not found." }, 404);
  const updated = await prisma.$transaction(async (transaction) => {
    const saved = await transaction.topic.update({
      where: { id: topic.id },
      data: { status: body.input.status },
      include: {
        translations: true,
        _count: { select: { modules: true } },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "TOPIC_SETTINGS_UPDATED",
        resourceType: "topic",
        resourceId: topic.id,
        metadata: { status: body.input.status },
      },
    });
    return saved;
  });
  return c.json(updated);
});

app.delete("/api/v1/admin/topics/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const topic = await prisma.topic.findUnique({
    where: { id: c.req.param("id") },
    include: { _count: { select: { modules: true } } },
  });
  if (!topic)
    return c.json({ error: "NOT_FOUND", message: "Topic not found." }, 404);
  await prisma.$transaction(async (transaction) => {
    await transaction.topic.delete({ where: { id: topic.id } });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "TOPIC_DELETED",
        resourceType: "topic",
        resourceId: topic.id,
        metadata: { moduleCount: topic._count.modules, slug: topic.slug },
      },
    });
  });
  return c.body(null, 204);
});

app.get("/api/v1/admin/modules", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.learningModule.findMany({
      where: c.req.query("courseId")
        ? { courseId: c.req.query("courseId") }
        : undefined,
      orderBy: [{ course: { order: "asc" } }, { order: "asc" }],
      take: page.limit,
      skip: page.offset,
      include: {
        translations: true,
        topics: {
          include: { topic: { include: { translations: true } } },
        },
        course: { select: { id: true, slug: true, translations: true } },
        lessons: {
          orderBy: { order: "asc" },
          include: {
            translations: true,
            quizzes: {
              select: { id: true, title: true, version: true, status: true },
            },
          },
        },
        _count: { select: { lessons: true } },
      },
    }),
  );
});

app.put("/api/v1/admin/modules/:id/card-flow", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const parsed = moduleCardFlowInputSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success)
    return c.json(
      {
        error: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "Invalid card flow.",
      },
      400,
    );
  const module = await prisma.learningModule.findUnique({
    where: { id: c.req.param("id") },
    select: { id: true },
  });
  if (!module)
    return c.json({ error: "NOT_FOUND", message: "Module not found." }, 404);
  const lessonIds = [
    ...new Set(
      parsed.data.cards.flatMap((card) =>
        card.lessonId ? [card.lessonId] : [],
      ),
    ),
  ];
  const lessons = lessonIds.length
    ? await prisma.lesson.findMany({
        where: { id: { in: lessonIds }, moduleId: module.id },
        select: { id: true },
      })
    : [];
  if (lessons.length !== lessonIds.length)
    return c.json(
      {
        error: "INVALID_CARD_REFERENCE",
        message: "Every lesson card must reference a lesson in this module.",
      },
      400,
    );
  const quizIds = [
    ...new Set(
      parsed.data.cards.flatMap((card) => (card.quizId ? [card.quizId] : [])),
    ),
  ];
  const quizzes = quizIds.length
    ? await prisma.quiz.findMany({
        where: { id: { in: quizIds }, lesson: { moduleId: module.id } },
        select: { id: true },
      })
    : [];
  if (quizzes.length !== quizIds.length)
    return c.json(
      {
        error: "INVALID_CARD_REFERENCE",
        message: "Every quiz card must reference a quiz in this module.",
      },
      400,
    );
  const cardFlow = parsed.data.cards.map((card, order) =>
    normalizeModuleCard(card, order + 1),
  );
  const updated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.learningModule.update({
      where: { id: module.id },
      data: { cardFlow },
    });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "MODULE_CARD_FLOW_UPDATED",
        resourceType: "module",
        resourceId: module.id,
        metadata: { cardCount: cardFlow.length },
      },
    });
    return result;
  });
  return c.json({ id: updated.id, cardFlow: updated.cardFlow });
});

app.get("/api/v1/admin/lessons", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.lesson.findMany({
      where: c.req.query("moduleId")
        ? { moduleId: c.req.query("moduleId") }
        : undefined,
      orderBy: [{ module: { order: "asc" } }, { order: "asc" }],
      take: page.limit,
      skip: page.offset,
      include: {
        translations: true,
        module: {
          select: {
            id: true,
            slug: true,
            order: true,
            translations: true,
            course: { select: { id: true, slug: true, translations: true } },
          },
        },
        quizzes: {
          select: { id: true, title: true, version: true, status: true },
        },
      },
    }),
  );
});

const courseRevisionInput = z.object({
  locale: z.enum(["am", "en"]),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(3000),
});
app.patch("/api/v1/admin/courses/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, courseRevisionInput);
  if ("denied" in body) return body.denied;
  const course = await prisma.course.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!course)
    return c.json({ error: "NOT_FOUND", message: "Course not found." }, 404);
  const latestRevision = await prisma.contentRevision.findFirst({
    where: {
      contentType: "course",
      contentId: course.id,
      locale: body.input.locale,
    },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const revision = await prisma.contentRevision.create({
    data: {
      contentType: "course",
      contentId: course.id,
      version: Math.max(
        course.contentVersion,
        (latestRevision?.version ?? 0) + 1,
      ),
      locale: body.input.locale,
      authorId: auth.userId,
      payload: body.input,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "COURSE_REVISION_CREATED",
      resourceType: "revision",
      resourceId: revision.id,
    },
  });
  return c.json(revision, 201);
});

app.patch("/api/v1/admin/courses/:id/settings", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(
    c,
    z.object({
      order: z.number().int().min(0).max(10000),
      status: z.enum(["DRAFT", "ARCHIVED"]).optional(),
    }),
  );
  if ("denied" in body) return body.denied;
  const course = await prisma.course.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!course)
    return c.json({ error: "NOT_FOUND", message: "Course not found." }, 404);
  const updated = await prisma.course.update({
    where: { id: course.id },
    data: {
      order: body.input.order,
      ...(body.input.status ? { status: body.input.status } : {}),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "COURSE_SETTINGS_UPDATED",
      resourceType: "course",
      resourceId: course.id,
    },
  });
  return c.json(updated);
});

const createCourseInput = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  locale: z.enum(["am", "en"]).default("am"),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(3000),
});
app.post("/api/v1/admin/courses", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, createCourseInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const course = await prisma.course.create({
    data: {
      slug: input.slug,
      status: "DRAFT",
      translations: {
        create: {
          locale: input.locale,
          title: input.title,
          description: input.description,
        },
      },
    },
    include: { translations: true },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "COURSE_CREATED",
      resourceType: "course",
      resourceId: course.id,
    },
  });
  return c.json(course, 201);
});

const createModuleInput = z.object({
  courseId: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  order: z.number().int().min(1),
  estimatedDuration: z.number().int().min(1).max(180).nullable().optional(),
  locale: z.enum(["am", "en"]).default("am"),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(3000).default(""),
  objectives: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
  topicIds: z.array(z.string().uuid()).max(50).default([]),
});
app.post("/api/v1/admin/modules", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, createModuleInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const topicIds = [...new Set(input.topicIds)];
  if (topicIds.length > 0) {
    const topicCount = await prisma.topic.count({
      where: { id: { in: topicIds } },
    });
    if (topicCount !== topicIds.length)
      return c.json(
        {
          error: "INVALID_TOPIC_REFERENCE",
          message: "One or more selected topics were not found.",
        },
        400,
      );
  }
  const module = await prisma.learningModule.create({
    data: {
      courseId: input.courseId,
      slug: input.slug,
      order: input.order,
      estimatedDuration: input.estimatedDuration ?? null,
      status: "DRAFT",
      translations: {
        create: {
          locale: input.locale,
          title: input.title,
          description: input.description,
          objectives: input.objectives,
        },
      },
      ...(topicIds.length > 0
        ? { topics: { create: topicIds.map((topicId) => ({ topicId })) } }
        : {}),
    },
    include: { translations: true, topics: true },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "MODULE_CREATED",
      resourceType: "module",
      resourceId: module.id,
    },
  });
  return c.json(module, 201);
});

const moduleRevisionInput = z.object({
  locale: z.enum(["am", "en"]),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(3000),
  objectives: z.array(z.string().trim().min(1).max(500)).max(20),
});
const lessonRevisionInput = z.object({
  locale: z.enum(["am", "en"]),
  title: z.string().trim().min(1).max(200),
  introduction: z.string().trim().max(3000).nullable().optional(),
  contentBlocks: z.array(z.json()).min(1).max(100),
  keyTakeaway: z.string().trim().max(1000).nullable().optional(),
});

app.patch("/api/v1/admin/modules/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, moduleRevisionInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const module = await prisma.learningModule.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!module)
    return c.json({ error: "NOT_FOUND", message: "Module not found." }, 404);
  const latestRevision = await prisma.contentRevision.findFirst({
    where: {
      contentType: "module",
      contentId: module.id,
      locale: input.locale,
    },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const revision = await prisma.contentRevision.create({
    data: {
      contentType: "module",
      contentId: module.id,
      version: Math.max(
        module.contentVersion,
        (latestRevision?.version ?? 0) + 1,
      ),
      locale: input.locale,
      authorId: auth.userId,
      payload: input,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "MODULE_REVISION_CREATED",
      resourceType: "revision",
      resourceId: revision.id,
    },
  });
  return c.json(revision, 201);
});

app.patch("/api/v1/admin/modules/:id/settings", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(
    c,
    z.object({
      order: z.number().int().min(1).max(10000),
      estimatedDuration: z.number().int().min(1).max(180).nullable(),
      status: z.enum(["DRAFT", "ARCHIVED"]).optional(),
      topicIds: z.array(z.string().uuid()).max(50).optional(),
    }),
  );
  if ("denied" in body) return body.denied;
  const module = await prisma.learningModule.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!module)
    return c.json({ error: "NOT_FOUND", message: "Module not found." }, 404);
  const conflict = await prisma.learningModule.findFirst({
    where: {
      courseId: module.courseId,
      order: body.input.order,
      id: { not: module.id },
    },
    select: { id: true },
  });
  if (conflict)
    return c.json(
      {
        error: "ORDER_IN_USE",
        message: "Another module already uses that order in this course.",
      },
      409,
    );
  const topicIds = body.input.topicIds
    ? [...new Set(body.input.topicIds)]
    : null;
  if (topicIds) {
    const topicCount = await prisma.topic.count({
      where: { id: { in: topicIds } },
    });
    if (topicCount !== topicIds.length)
      return c.json(
        {
          error: "INVALID_TOPIC_REFERENCE",
          message: "One or more selected topics were not found.",
        },
        400,
      );
  }
  const updated = await prisma.$transaction(async (transaction) => {
    const updatedModule = await transaction.learningModule.update({
      where: { id: module.id },
      data: {
        order: body.input.order,
        estimatedDuration: body.input.estimatedDuration,
        ...(body.input.status ? { status: body.input.status } : {}),
      },
    });
    if (topicIds) {
      await transaction.moduleTopic.deleteMany({
        where: { moduleId: module.id },
      });
      if (topicIds.length > 0) {
        await transaction.moduleTopic.createMany({
          data: topicIds.map((topicId) => ({ moduleId: module.id, topicId })),
        });
      }
    }
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "MODULE_SETTINGS_UPDATED",
        resourceType: "module",
        resourceId: module.id,
        ...(topicIds ? { metadata: { topicIds } } : {}),
      },
    });
    return updatedModule;
  });
  return c.json(updated);
});

const createLessonInput = z.object({
  moduleId: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  order: z.number().int().min(1),
  estimatedDuration: z.number().int().min(1).max(180).default(7),
  ...lessonRevisionInput.shape,
});
app.post("/api/v1/admin/lessons", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, createLessonInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const lesson = await prisma.lesson.create({
    data: {
      moduleId: input.moduleId,
      slug: input.slug,
      order: input.order,
      estimatedDuration: input.estimatedDuration,
      status: "DRAFT",
      translations: {
        create: {
          locale: input.locale,
          title: input.title,
          introduction: input.introduction,
          contentBlocks: input.contentBlocks,
          keyTakeaway: input.keyTakeaway,
        },
      },
    },
  });
  const revision = await prisma.contentRevision.create({
    data: {
      contentType: "lesson",
      contentId: lesson.id,
      version: lesson.contentVersion,
      locale: input.locale,
      authorId: auth.userId,
      payload: {
        locale: input.locale,
        title: input.title,
        introduction: input.introduction ?? null,
        contentBlocks: input.contentBlocks,
        keyTakeaway: input.keyTakeaway ?? null,
      },
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "LESSON_CREATED",
      resourceType: "lesson",
      resourceId: lesson.id,
    },
  });
  return c.json({ lesson, revision }, 201);
});

app.patch("/api/v1/admin/lessons/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, lessonRevisionInput);
  if ("denied" in body) return body.denied;
  const input = body.input;
  const lesson = await prisma.lesson.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!lesson)
    return c.json({ error: "NOT_FOUND", message: "Lesson not found." }, 404);
  const latestRevision = await prisma.contentRevision.findFirst({
    where: {
      contentType: "lesson",
      contentId: lesson.id,
      locale: input.locale,
    },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const revision = await prisma.contentRevision.create({
    data: {
      contentType: "lesson",
      contentId: lesson.id,
      version: Math.max(
        lesson.contentVersion,
        (latestRevision?.version ?? 0) + 1,
      ),
      locale: input.locale,
      authorId: auth.userId,
      payload: input,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "LESSON_REVISION_CREATED",
      resourceType: "revision",
      resourceId: revision.id,
    },
  });
  return c.json(revision, 201);
});

app.patch("/api/v1/admin/lessons/:id/settings", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(
    c,
    z.object({
      order: z.number().int().min(1).max(10000),
      estimatedDuration: z.number().int().min(1).max(180),
      status: z.enum(["DRAFT", "ARCHIVED"]).optional(),
    }),
  );
  if ("denied" in body) return body.denied;
  const lesson = await prisma.lesson.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!lesson)
    return c.json({ error: "NOT_FOUND", message: "Lesson not found." }, 404);
  const conflict = await prisma.lesson.findFirst({
    where: {
      moduleId: lesson.moduleId,
      order: body.input.order,
      id: { not: lesson.id },
    },
    select: { id: true },
  });
  if (conflict)
    return c.json(
      {
        error: "ORDER_IN_USE",
        message: "Another lesson already uses that order in this module.",
      },
      409,
    );
  const updated = await prisma.lesson.update({
    where: { id: lesson.id },
    data: {
      order: body.input.order,
      estimatedDuration: body.input.estimatedDuration,
      ...(body.input.status ? { status: body.input.status } : {}),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "LESSON_SETTINGS_UPDATED",
      resourceType: "lesson",
      resourceId: lesson.id,
    },
  });
  return c.json(updated);
});

const quizOptionInput = z.object({
  optionKey: z.string().trim().min(1).max(80),
  isCorrect: z.boolean(),
  order: z.number().int().min(1),
  translations: z
    .array(
      z.object({
        locale: z.enum(["am", "en"]),
        label: z.string().trim().min(1).max(500),
      }),
    )
    .min(1)
    .max(2),
});
const quizQuestionInput = z.object({
  questionType: z.enum([
    "SELF_CHECK",
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "TRUE_FALSE",
  ]),
  order: z.number().int().min(1),
  points: z.number().int().min(0).max(100),
  configuration: z.record(z.string(), z.json()).optional(),
  translations: z
    .array(
      z.object({
        locale: z.enum(["am", "en"]),
        questionText: z.string().trim().min(1).max(2000),
        explanation: z.string().trim().max(2000).nullable().optional(),
      }),
    )
    .min(1)
    .max(2),
  options: z.array(quizOptionInput).max(20).default([]),
});
const quizConfigurationInput = z.object({
  feedback: z.enum(["immediate", "after_submission"]).optional(),
  showExplanations: z.boolean().optional(),
  randomizeQuestions: z.boolean().optional(),
  randomizeOptions: z.boolean().optional(),
});
const quizBaseInput = z.object({
  lessonId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  passingScore: z.number().int().min(0).max(100),
  maxAttempts: z.number().int().min(1).max(100).nullable(),
  configuration: quizConfigurationInput.optional(),
  questions: z.array(quizQuestionInput).min(1).max(100),
});
const validateQuizQuestions = (
  { questions }: Pick<z.output<typeof quizBaseInput>, "questions">,
  context: z.RefinementCtx,
) => {
    if (
      new Set(questions.map((question) => question.order)).size !==
      questions.length
    ) {
      context.addIssue({
        code: "custom",
        message: "Question orders must be unique.",
        path: ["questions"],
      });
    }
    questions.forEach((question, index) => {
      if (
        question.questionType !== "SELF_CHECK" &&
        question.options.length < 2
      ) {
        context.addIssue({
          code: "custom",
          message: "Choice questions need at least two options.",
          path: ["questions", index, "options"],
        });
      }
      if (
        question.questionType === "TRUE_FALSE" &&
        question.options.length !== 2
      ) {
        context.addIssue({
          code: "custom",
          message: "True/false questions need exactly two options.",
          path: ["questions", index, "options"],
        });
      }
      if (
        question.questionType === "MULTIPLE_CHOICE" &&
        !question.options.some((option) => option.isCorrect)
      ) {
        context.addIssue({
          code: "custom",
          message:
            "Multiple-choice questions need at least one correct option.",
          path: ["questions", index, "options"],
        });
      }
      if (
        ["SINGLE_CHOICE", "TRUE_FALSE"].includes(question.questionType) &&
        question.options.filter((option) => option.isCorrect).length !== 1
      ) {
        context.addIssue({
          code: "custom",
          message: "Single-answer questions need exactly one correct option.",
          path: ["questions", index, "options"],
        });
      }
      if (
        new Set(question.options.map((option) => option.optionKey)).size !==
          question.options.length ||
        new Set(question.options.map((option) => option.order)).size !==
          question.options.length
      ) {
        context.addIssue({
          code: "custom",
          message: "Option keys and orders must be unique within a question.",
          path: ["questions", index, "options"],
        });
      }
      if (
        new Set(question.translations.map((translation) => translation.locale))
          .size !== question.translations.length ||
        question.options.some(
          (option) =>
            new Set(
              option.translations.map((translation) => translation.locale),
            ).size !== option.translations.length,
        )
      ) {
        context.addIssue({
          code: "custom",
          message: "A locale may only be entered once per question or option.",
          path: ["questions", index, "translations"],
        });
      }
    });
};
const quizInput = quizBaseInput.superRefine(validateQuizQuestions);
const quizUpdateInput = quizBaseInput
  .omit({ lessonId: true })
  .superRefine(validateQuizQuestions);

app.get("/api/v1/admin/quizzes", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.quiz.findMany({
      orderBy: [{ lesson: { order: "asc" } }, { version: "desc" }],
      take: page.limit,
      skip: page.offset,
      include: {
        _count: { select: { attempts: true } },
        lesson: {
          select: {
            id: true,
            slug: true,
            translations: true,
            module: {
              select: {
                id: true,
                slug: true,
                translations: true,
                course: { select: { id: true, slug: true } },
              },
            },
          },
        },
        questions: {
          orderBy: { order: "asc" },
          include: {
            translations: true,
            options: {
              orderBy: { order: "asc" },
              include: { translations: true },
            },
          },
        },
      },
    }),
  );
});

const createQuizQuestions = (questions: z.output<typeof quizQuestionInput>[]) =>
  questions.map((question) => ({
    questionType: question.questionType,
    order: question.order,
    points: question.points,
    configuration: question.configuration,
    translations: {
      create: question.translations.map((translation) => ({
        locale: translation.locale,
        questionText: translation.questionText,
        explanation: translation.explanation ?? null,
      })),
    },
    options: {
      create: question.options.map((option) => ({
        optionKey: option.optionKey,
        isCorrect: option.isCorrect,
        order: option.order,
        translations: { create: option.translations },
      })),
    },
  }));

app.post("/api/v1/admin/quizzes", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, quizInput);
  if ("denied" in body) return body.denied;
  const lesson = await prisma.lesson.findUnique({
    where: { id: body.input.lessonId },
  });
  if (!lesson)
    return c.json({ error: "NOT_FOUND", message: "Lesson not found." }, 404);
  const latest = await prisma.quiz.findFirst({
    where: { lessonId: lesson.id },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const quiz = await prisma.quiz.create({
    data: {
      lessonId: lesson.id,
      title: body.input.title,
      version: (latest?.version ?? 0) + 1,
      passingScore: body.input.passingScore,
      maxAttempts: body.input.maxAttempts,
      configuration: body.input.configuration ?? {},
      status: "DRAFT",
      questions: { create: createQuizQuestions(body.input.questions) },
    },
    include: {
      questions: {
        include: {
          translations: true,
          options: { include: { translations: true } },
        },
      },
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "QUIZ_CREATED",
      resourceType: "quiz",
      resourceId: quiz.id,
    },
  });
  return c.json(quiz, 201);
});

app.patch("/api/v1/admin/quizzes/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, quizUpdateInput);
  if ("denied" in body) return body.denied;
  const quiz = await prisma.quiz.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!quiz)
    return c.json({ error: "NOT_FOUND", message: "Quiz not found." }, 404);
  const attempts = await prisma.quizAttempt.count({
    where: { quizId: quiz.id },
  });
  if (attempts > 0) {
    return c.json(
      {
        error: "IMMUTABLE_VERSION",
        message:
          "Quizzes with learner attempts are immutable. Create a new version instead.",
      },
      409,
    );
  }
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.quizQuestion.deleteMany({ where: { quizId: quiz.id } });
    return transaction.quiz.update({
      where: { id: quiz.id },
      data: {
        title: body.input.title,
        passingScore: body.input.passingScore,
        maxAttempts: body.input.maxAttempts,
        configuration: body.input.configuration ?? {},
        questions: { create: createQuizQuestions(body.input.questions) },
      },
      include: {
        questions: {
          orderBy: { order: "asc" },
          include: {
            translations: true,
            options: {
              orderBy: { order: "asc" },
              include: { translations: true },
            },
          },
        },
      },
    });
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "QUIZ_UPDATED",
      resourceType: "quiz",
      resourceId: quiz.id,
    },
  });
  return c.json(updated);
});

app.delete("/api/v1/admin/quizzes/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const quiz = await prisma.quiz.findUnique({
    where: { id: c.req.param("id") },
    include: { _count: { select: { attempts: true } } },
  });
  if (!quiz)
    return c.json({ error: "NOT_FOUND", message: "Quiz not found." }, 404);
  if (quiz._count.attempts > 0) {
    return c.json(
      {
        error: "QUIZ_HAS_ATTEMPTS",
        message:
          "Quizzes with learner attempts cannot be deleted. Keep the version to preserve learner history.",
      },
      409,
    );
  }
  await prisma.$transaction(async (transaction) => {
    await transaction.quiz.delete({ where: { id: quiz.id } });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId,
        action: "QUIZ_DELETED",
        resourceType: "quiz",
        resourceId: quiz.id,
        metadata: {
          lessonId: quiz.lessonId,
          title: quiz.title,
          version: quiz.version,
        },
      },
    });
  });
  return c.body(null, 204);
});

app.post("/api/v1/admin/quizzes/:id/publish", async (c) => {
  const auth = await requirePermission(c, "content.publish");
  if ("denied" in auth) return auth.denied;
  const quiz = await prisma.quiz.findUnique({
    where: { id: c.req.param("id") },
    include: { questions: { include: { translations: true, options: true } } },
  });
  if (!quiz)
    return c.json({ error: "NOT_FOUND", message: "Quiz not found." }, 404);
  if (quiz.status !== "DRAFT")
    return c.json(
      {
        error: "INVALID_STATE",
        message: "Only draft quizzes can be published.",
      },
      409,
    );
  if (
    quiz.questions.length === 0 ||
    quiz.questions.some(
      (question) =>
        question.translations.length === 0 ||
        (question.questionType !== "SELF_CHECK" &&
          (question.options.length < 2 ||
            !question.options.some((option) => option.isCorrect) ||
            (["SINGLE_CHOICE", "TRUE_FALSE"].includes(question.questionType) &&
              question.options.filter((option) => option.isCorrect).length !==
                1) ||
            (question.questionType === "TRUE_FALSE" &&
              question.options.length !== 2))),
    )
  ) {
    return c.json(
      {
        error: "INCOMPLETE_CONTENT",
        message:
          "Add at least one question and a translation for each question before publishing.",
      },
      400,
    );
  }
  const updated = await prisma.quiz.update({
    where: { id: quiz.id },
    data: { status: "PUBLISHED" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "QUIZ_PUBLISHED",
      resourceType: "quiz",
      resourceId: quiz.id,
    },
  });
  return c.json(updated);
});

const assessmentInput = z
  .object({
    assessmentType: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9_-]+$/),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(3000),
    scoringConfiguration: z.record(z.string(), z.json()),
    sections: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(200),
          description: z.string().trim().max(1000).nullable().optional(),
          order: z.number().int().min(1),
          questions: z
            .array(
              z.object({
                questionKey: z.string().trim().min(1).max(100),
                questionType: z.string().trim().min(1).max(80),
                isRequired: z.boolean().default(true),
                order: z.number().int().min(1),
                scoringWeight: z.number().int().min(0).max(100),
                configuration: z.record(z.string(), z.json()).optional(),
                translations: z
                  .array(
                    z.object({
                      locale: z.enum(["am", "en"]),
                      questionText: z.string().trim().min(1).max(2000),
                      helpText: z
                        .string()
                        .trim()
                        .max(1000)
                        .nullable()
                        .optional(),
                    }),
                  )
                  .min(1)
                  .max(2),
                options: z
                  .array(
                    z.object({
                      optionKey: z.string().trim().min(1).max(80),
                      score: z.number().int().min(0).max(100),
                      order: z.number().int().min(1),
                      translations: z
                        .array(
                          z.object({
                            locale: z.enum(["am", "en"]),
                            label: z.string().trim().min(1).max(500),
                          }),
                        )
                        .min(1)
                        .max(2),
                    }),
                  )
                  .max(30)
                  .default([]),
              }),
            )
            .min(1)
            .max(100),
        }),
      )
      .min(1)
      .max(50),
  })
  .superRefine(({ sections }, context) => {
    if (
      new Set(sections.map((section) => section.order)).size !== sections.length
    ) {
      context.addIssue({
        code: "custom",
        message: "Section orders must be unique.",
        path: ["sections"],
      });
    }
    sections.forEach((section, sectionIndex) => {
      if (
        new Set(section.questions.map((question) => question.order)).size !==
        section.questions.length
      ) {
        context.addIssue({
          code: "custom",
          message: "Question orders must be unique within a section.",
          path: ["sections", sectionIndex, "questions"],
        });
      }
    });
  });

const createAssessmentSections = (
  sections: z.output<typeof assessmentInput>["sections"],
) =>
  sections.map((section) => ({
    title: section.title,
    description: section.description ?? null,
    order: section.order,
    questions: {
      create: section.questions.map((question) => ({
        questionKey: question.questionKey,
        questionType: question.questionType,
        isRequired: question.isRequired,
        order: question.order,
        scoringWeight: question.scoringWeight,
        configuration: question.configuration,
        translations: {
          create: question.translations.map((translation) => ({
            locale: translation.locale,
            questionText: translation.questionText,
            helpText: translation.helpText ?? null,
          })),
        },
        options: {
          create: question.options.map((option) => ({
            optionKey: option.optionKey,
            score: option.score,
            order: option.order,
            translations: { create: option.translations },
          })),
        },
      })),
    },
  }));

app.get("/api/v1/admin/assessments", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.assessmentDefinition.findMany({
      orderBy: [{ assessmentType: "asc" }, { version: "desc" }],
      take: page.limit,
      skip: page.offset,
      include: {
        _count: { select: { attempts: true } },
        sections: {
          orderBy: { order: "asc" },
          include: {
            questions: {
              orderBy: { order: "asc" },
              include: {
                translations: true,
                options: {
                  orderBy: { order: "asc" },
                  include: { translations: true },
                },
              },
            },
          },
        },
      },
    }),
  );
});

app.post("/api/v1/admin/assessments", async (c) => {
  const auth = await requirePermission(c, "assessment.manage");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, assessmentInput);
  if ("denied" in body) return body.denied;
  const latest = await prisma.assessmentDefinition.findFirst({
    where: { assessmentType: body.input.assessmentType },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const assessment = await prisma.assessmentDefinition.create({
    data: {
      assessmentType: body.input.assessmentType,
      version: (latest?.version ?? 0) + 1,
      title: body.input.title,
      description: body.input.description,
      scoringConfiguration: body.input.scoringConfiguration,
      status: "DRAFT",
      sections: { create: createAssessmentSections(body.input.sections) },
    },
    include: {
      sections: {
        orderBy: { order: "asc" },
        include: {
          questions: {
            orderBy: { order: "asc" },
            include: {
              translations: true,
              options: { include: { translations: true } },
            },
          },
        },
      },
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "ASSESSMENT_VERSION_CREATED",
      resourceType: "assessment",
      resourceId: assessment.id,
      metadata: { version: assessment.version },
    },
  });
  return c.json(assessment, 201);
});

app.patch("/api/v1/admin/assessments/:id", async (c) => {
  const auth = await requirePermission(c, "assessment.manage");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, assessmentInput);
  if ("denied" in body) return body.denied;
  const assessment = await prisma.assessmentDefinition.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!assessment)
    return c.json(
      { error: "NOT_FOUND", message: "Assessment not found." },
      404,
    );
  if (
    assessment.status !== "DRAFT" ||
    assessment.assessmentType !== body.input.assessmentType
  ) {
    return c.json(
      {
        error: "IMMUTABLE_VERSION",
        message:
          "Only draft versions can be edited. Create a new version to change a published assessment.",
      },
      409,
    );
  }
  const attempts = await prisma.assessmentAttempt.count({
    where: { assessmentId: assessment.id },
  });
  if (attempts > 0) {
    return c.json(
      {
        error: "IMMUTABLE_VERSION",
        message:
          "This assessment version has learner attempts and cannot be changed.",
      },
      409,
    );
  }
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.assessmentSection.deleteMany({
      where: { assessmentId: assessment.id },
    });
    return transaction.assessmentDefinition.update({
      where: { id: assessment.id },
      data: {
        title: body.input.title,
        description: body.input.description,
        scoringConfiguration: body.input.scoringConfiguration,
        sections: { create: createAssessmentSections(body.input.sections) },
      },
      include: {
        sections: {
          orderBy: { order: "asc" },
          include: {
            questions: {
              orderBy: { order: "asc" },
              include: {
                translations: true,
                options: { include: { translations: true } },
              },
            },
          },
        },
      },
    });
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "ASSESSMENT_DRAFT_UPDATED",
      resourceType: "assessment",
      resourceId: assessment.id,
    },
  });
  return c.json(updated);
});

app.post("/api/v1/admin/assessments/:id/publish", async (c) => {
  const auth = await requirePermission(c, "assessment.manage");
  if ("denied" in auth) return auth.denied;
  const publishing = await requirePermission(c, "content.publish");
  if ("denied" in publishing) return publishing.denied;
  const assessment = await prisma.assessmentDefinition.findUnique({
    where: { id: c.req.param("id") },
    include: {
      sections: { include: { questions: { include: { translations: true } } } },
    },
  });
  if (!assessment)
    return c.json(
      { error: "NOT_FOUND", message: "Assessment not found." },
      404,
    );
  if (assessment.status !== "DRAFT")
    return c.json(
      {
        error: "INVALID_STATE",
        message: "Only draft assessments can be published.",
      },
      409,
    );
  if (
    assessment.sections.length === 0 ||
    assessment.sections.some(
      (section) =>
        section.questions.length === 0 ||
        section.questions.some(
          (question) => question.translations.length === 0,
        ),
    )
  ) {
    return c.json(
      {
        error: "INCOMPLETE_CONTENT",
        message:
          "Add translated questions to every assessment section before publishing.",
      },
      400,
    );
  }
  const updated = await prisma.assessmentDefinition.update({
    where: { id: assessment.id },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "ASSESSMENT_PUBLISHED",
      resourceType: "assessment",
      resourceId: assessment.id,
      metadata: { version: assessment.version },
    },
  });
  return c.json(updated);
});

app.get("/api/v1/admin/editors", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  const [users, roles, permissions] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: page.limit,
      skip: page.offset,
      select: {
        id: true,
        email: true,
        status: true,
        createdAt: true,
        profile: { select: { displayName: true } },
        roles: { include: { role: { select: { id: true, name: true } } } },
      },
    }),
    prisma.role.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { users: true } },
        permissions: { include: { permission: true } },
      },
    }),
    prisma.permission.findMany({ orderBy: { key: "asc" } }),
  ]);
  return c.json({
    users,
    roles: roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      userCount: role._count.users,
      permissions: role.permissions.map((item) => item.permission),
    })),
    permissions,
  });
});

app.get("/api/v1/admin/users/:id", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const userId = c.req.param("id");
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      status: true,
      createdAt: true,
      profile: {
        select: {
          displayName: true,
          preferredLanguage: true,
          timezone: true,
          dateOfBirth: true,
          learningPreferences: true,
        },
      },
      roles: { include: { role: { select: { id: true, name: true } } } },
      lessonProgress: {
        select: {
          status: true,
          completedStages: true,
          completedAt: true,
          updatedAt: true,
          lesson: {
            select: {
              id: true,
              slug: true,
              translations: { select: { locale: true, title: true } },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      },
      moduleProgress: {
        select: {
          status: true,
          completionPercentage: true,
          startedAt: true,
          completedAt: true,
          module: {
            select: {
              id: true,
              slug: true,
              translations: { select: { locale: true, title: true } },
            },
          },
        },
        orderBy: { completedAt: "desc" },
      },
      assessments: {
        select: {
          id: true,
          status: true,
          startedAt: true,
          completedAt: true,
          assessmentVersion: true,
          assessment: { select: { id: true, title: true, assessmentType: true } },
          result: {
            select: {
              inattentionScore: true,
              hyperactivityScore: true,
              emotionalRegulationScore: true,
              recommendationSummary: true,
              calculatedAt: true,
            },
          },
        },
        orderBy: { startedAt: "desc" },
      },
    },
  });
  if (!user) {
    return c.json({ error: "NOT_FOUND", message: "User not found." }, 404);
  }
  return c.json(user);
});

app.get("/api/v1/admin/self-reflections", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const attempts = await prisma.assessmentAttempt.findMany({
    orderBy: [{ completedAt: "desc" }, { startedAt: "desc" }],
    take: 200,
    select: {
      id: true,
      status: true,
      startedAt: true,
      completedAt: true,
      assessmentVersion: true,
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { displayName: true } },
        },
      },
      assessment: {
        select: { id: true, title: true, assessmentType: true },
      },
      result: {
        select: {
          inattentionScore: true,
          hyperactivityScore: true,
          emotionalRegulationScore: true,
          recommendationSummary: true,
          calculatedAt: true,
        },
      },
      _count: { select: { responses: true } },
    },
  });
  return c.json(
    attempts.map((attempt) => ({
      id: attempt.id,
      status: attempt.status,
      startedAt: attempt.startedAt,
      completedAt: attempt.completedAt,
      assessmentVersion: attempt.assessmentVersion,
      user: {
        id: attempt.user.id,
        email: attempt.user.email,
        displayName: attempt.user.profile?.displayName ?? null,
      },
      assessment: attempt.assessment,
      result: attempt.result,
      responseCount: attempt._count.responses,
    })),
  );
});

app.get("/api/v1/admin/self-reflections/:id", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: c.req.param("id") },
    select: {
      id: true,
      status: true,
      startedAt: true,
      completedAt: true,
      assessmentVersion: true,
      user: {
        select: {
          id: true,
          email: true,
          profile: { select: { displayName: true, preferredLanguage: true } },
        },
      },
      assessment: {
        select: {
          id: true,
          title: true,
          assessmentType: true,
          sections: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              key: true,
              title: true,
              translations: { select: { locale: true, title: true } },
              questions: {
                orderBy: { order: "asc" },
                select: {
                  id: true,
                  questionKey: true,
                  order: true,
                  translations: {
                    select: { locale: true, questionText: true },
                  },
                  options: {
                    orderBy: { order: "asc" },
                    select: {
                      optionKey: true,
                      score: true,
                      translations: { select: { locale: true, label: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      responses: {
        select: { questionId: true, answer: true, score: true },
      },
      result: {
        select: {
          inattentionScore: true,
          hyperactivityScore: true,
          emotionalRegulationScore: true,
          recommendationSummary: true,
          calculatedAt: true,
        },
      },
    },
  });
  if (!attempt) {
    return c.json({ error: "NOT_FOUND", message: "Self-reflection not found." }, 404);
  }
  const responseByQuestion = new Map(
    attempt.responses.map((response) => [response.questionId, response]),
  );
  const answers = attempt.assessment.sections
    .flatMap((section) =>
      section.questions.map((question) => {
        const response = responseByQuestion.get(question.id);
        const answerRecord =
          response?.answer && typeof response.answer === "object"
            ? (response.answer as Record<string, unknown>)
            : {};
        const skipped = answerRecord.skipped === true;
        const optionKey =
          typeof answerRecord.optionKey === "string"
            ? answerRecord.optionKey
            : null;
        if (!response || skipped || !optionKey) return null;
        const option = question.options.find(
          (item) => item.optionKey === optionKey,
        );
        const sectionTranslation = translationFor(section.translations, "en").translation;
        return {
          questionId: question.id,
          section: sectionTranslation?.title ?? section.title,
          question:
            translationFor(question.translations, "en").translation?.questionText ??
            question.questionKey,
          answer: option
            ? (translationFor(option.translations, "en").translation?.label ?? optionKey)
            : optionKey,
          score: response.score ?? null,
        };
      }),
    )
    .filter((answer) => answer !== null);
  return c.json({
    id: attempt.id,
    status: attempt.status,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    assessmentVersion: attempt.assessmentVersion,
    user: {
      id: attempt.user.id,
      email: attempt.user.email,
      displayName: attempt.user.profile?.displayName ?? null,
      preferredLanguage: attempt.user.profile?.preferredLanguage ?? "am",
    },
    assessment: {
      id: attempt.assessment.id,
      title: attempt.assessment.title,
      assessmentType: attempt.assessment.assessmentType,
    },
    result: attempt.result,
    answers,
  });
});

app.patch("/api/v1/admin/users/:id/status", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const userId = c.req.param("id");
  const body = await validatedJson(
    c,
    z.object({ status: z.enum(["ACTIVE", "DISABLED"]) }),
  );
  if ("denied" in body) return body.denied;
  if (userId === auth.userId) {
    return c.json(
      { error: "FORBIDDEN", message: "You cannot change your own account status." },
      403,
    );
  }
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true },
  });
  if (!user) {
    return c.json({ error: "NOT_FOUND", message: "User not found." }, 404);
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { status: body.input.status },
    select: { id: true, status: true },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CMS_USER_STATUS_UPDATED",
      resourceType: "user",
      resourceId: userId,
      metadata: { status: body.input.status },
    },
  });
  return c.json(updated);
});

const roleInput = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Z][A-Z0-9_]+$/),
    description: z.string().trim().max(500).nullable().optional(),
    permissionKeys: z.array(z.string().trim().min(1).max(100)).max(50),
  })
  .superRefine(({ permissionKeys }, context) => {
    if (new Set(permissionKeys).size !== permissionKeys.length) {
      context.addIssue({
        code: "custom",
        message: "Permission keys must be unique.",
        path: ["permissionKeys"],
      });
    }
  });

app.post("/api/v1/admin/roles", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, roleInput);
  if ("denied" in body) return body.denied;
  const permissions = await prisma.permission.findMany({
    where: { key: { in: body.input.permissionKeys } },
  });
  if (permissions.length !== body.input.permissionKeys.length) {
    return c.json(
      {
        error: "INVALID_PERMISSION",
        message: "One or more permission keys are not recognized.",
      },
      400,
    );
  }
  const role = await prisma.role.create({
    data: {
      name: body.input.name,
      description: body.input.description ?? null,
      permissions: {
        create: permissions.map((permission) => ({
          permissionId: permission.id,
        })),
      },
    },
    include: { permissions: { include: { permission: true } } },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CMS_ROLE_CREATED",
      resourceType: "role",
      resourceId: role.id,
    },
  });
  return c.json(role, 201);
});

app.patch("/api/v1/admin/roles/:id", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, roleInput.omit({ name: true }));
  if ("denied" in body) return body.denied;
  const role = await prisma.role.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!role)
    return c.json({ error: "NOT_FOUND", message: "Role not found." }, 404);
  if (role.name === "ADMIN")
    return c.json(
      { error: "IMMUTABLE_ROLE", message: "The ADMIN role cannot be changed." },
      409,
    );
  const permissions = await prisma.permission.findMany({
    where: { key: { in: body.input.permissionKeys } },
  });
  if (permissions.length !== body.input.permissionKeys.length) {
    return c.json(
      {
        error: "INVALID_PERMISSION",
        message: "One or more permission keys are not recognized.",
      },
      400,
    );
  }
  const updated = await prisma.$transaction(async (transaction) => {
    await transaction.rolePermission.deleteMany({ where: { roleId: role.id } });
    return transaction.role.update({
      where: { id: role.id },
      data: {
        description: body.input.description ?? null,
        permissions: {
          create: permissions.map((permission) => ({
            permissionId: permission.id,
          })),
        },
      },
      include: { permissions: { include: { permission: true } } },
    });
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CMS_ROLE_UPDATED",
      resourceType: "role",
      resourceId: role.id,
    },
  });
  return c.json(updated);
});

app.put("/api/v1/admin/users/:id/roles", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(
    c,
    z.object({ roleIds: z.array(z.string().uuid()).max(20) }),
  );
  if ("denied" in body) return body.denied;
  if (new Set(body.input.roleIds).size !== body.input.roleIds.length) {
    return c.json(
      {
        error: "VALIDATION_ERROR",
        message: "Role assignments must be unique.",
      },
      400,
    );
  }
  const user = await prisma.user.findFirst({
    where: { id: c.req.param("id"), deletedAt: null },
    select: { id: true },
  });
  if (!user)
    return c.json({ error: "NOT_FOUND", message: "User not found." }, 404);
  const roles = await prisma.role.findMany({
    where: { id: { in: body.input.roleIds } },
    select: { id: true, name: true },
  });
  if (roles.length !== body.input.roleIds.length) {
    return c.json(
      {
        error: "INVALID_ROLE",
        message: "One or more selected roles do not exist.",
      },
      400,
    );
  }
  const adminRole = roles.find((role) => role.name === "ADMIN");
  if (adminRole) {
    const actorIsAdmin = await prisma.userRole.findUnique({
      where: { userId_roleId: { userId: auth.userId, roleId: adminRole.id } },
      select: { roleId: true },
    });
    if (!actorIsAdmin) {
      return c.json(
        {
          error: "FORBIDDEN",
          message: "Only an ADMIN can assign the ADMIN role.",
        },
        403,
      );
    }
  }
  const assignments = await prisma.$transaction(async (transaction) => {
    await transaction.userRole.deleteMany({ where: { userId: user.id } });
    if (body.input.roleIds.length) {
      await transaction.userRole.createMany({
        data: body.input.roleIds.map((roleId) => ({ userId: user.id, roleId })),
      });
    }
    return transaction.userRole.findMany({
      where: { userId: user.id },
      include: { role: { select: { id: true, name: true } } },
    });
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CMS_USER_ROLES_UPDATED",
      resourceType: "user",
      resourceId: user.id,
      metadata: { roleIds: body.input.roleIds },
    },
  });
  return c.json(assignments);
});

app.delete("/api/v1/admin/roles/:id", async (c) => {
  const auth = await requirePermission(c, "users.manage");
  if ("denied" in auth) return auth.denied;
  const role = await prisma.role.findUnique({
    where: { id: c.req.param("id") },
    include: { _count: { select: { users: true } } },
  });
  if (!role)
    return c.json({ error: "NOT_FOUND", message: "Role not found." }, 404);
  if (role.name === "ADMIN" || role._count.users > 0) {
    return c.json(
      {
        error: "ROLE_IN_USE",
        message:
          "The ADMIN role and roles assigned to users cannot be deleted.",
      },
      409,
    );
  }
  await prisma.role.delete({ where: { id: role.id } });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CMS_ROLE_DELETED",
      resourceType: "role",
      resourceId: role.id,
    },
  });
  return c.body(null, 204);
});

const mediaTypes = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  audio: ["audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
  document: ["application/pdf"],
  illustration: ["image/svg+xml", "image/png", "image/webp"],
} as const;
const mediaInput = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    mediaType: z.enum(["image", "audio", "video", "document", "illustration"]),
    mimeType: z.string().trim().min(1).max(120),
    url: z.string().url().max(2000),
    altText: z.string().trim().max(500).nullable().optional(),
    sizeBytes: z
      .number()
      .int()
      .positive()
      .max(50 * 1024 * 1024)
      .nullable()
      .optional(),
    metadata: z.record(z.string(), z.json()).optional(),
  })
  .superRefine((media, context) => {
    const allowed = mediaTypes[media.mediaType];
    if (
      !(allowed as readonly string[]).includes(media.mimeType.toLowerCase())
    ) {
      context.addIssue({
        code: "custom",
        message: "The file type does not match the selected media category.",
        path: ["mimeType"],
      });
    }
    if (!["http:", "https:"].includes(new URL(media.url).protocol)) {
      context.addIssue({
        code: "custom",
        message: "Media URLs must use HTTP or HTTPS.",
        path: ["url"],
      });
    }
  });

app.get("/api/v1/admin/media", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const mediaType = c.req.query("type");
  if (mediaType && !Object.hasOwn(mediaTypes, mediaType)) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Invalid media category." },
      400,
    );
  }
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  return c.json(
    await prisma.mediaAsset.findMany({
      where: mediaType ? { mediaType } : undefined,
      orderBy: { createdAt: "desc" },
      take: page.limit,
      skip: page.offset,
    }),
  );
});

app.post("/api/v1/admin/media", async (c) => {
  const auth = await requirePermission(c, "media.manage");
  if ("denied" in auth) return auth.denied;
  const body = await validatedJson(c, mediaInput);
  if ("denied" in body) return body.denied;
  const asset = await prisma.mediaAsset.create({
    data: {
      ...body.input,
      altText: body.input.altText ?? null,
      sizeBytes: body.input.sizeBytes ?? null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "MEDIA_ASSET_ADDED",
      resourceType: "media",
      resourceId: asset.id,
    },
  });
  return c.json(asset, 201);
});

app.delete("/api/v1/admin/media/:id", async (c) => {
  const auth = await requirePermission(c, "media.manage");
  if ("denied" in auth) return auth.denied;
  const asset = await prisma.mediaAsset.findUnique({
    where: { id: c.req.param("id") },
  });
  if (!asset)
    return c.json(
      { error: "NOT_FOUND", message: "Media asset not found." },
      404,
    );
  await prisma.mediaAsset.delete({ where: { id: asset.id } });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "MEDIA_ASSET_REMOVED",
      resourceType: "media",
      resourceId: asset.id,
    },
  });
  return c.body(null, 204);
});

app.post("/api/v1/admin/content/:id/submit-review", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const revision = await prisma.contentRevision.findFirst({
    where: { id: c.req.param("id"), status: "DRAFT", authorId: auth.userId },
  });
  if (!revision)
    return c.json(
      { error: "NOT_FOUND", message: "Your draft revision was not found." },
      404,
    );
  const updated = await prisma.contentRevision.update({
    where: { id: revision.id },
    data: { status: "IN_REVIEW" },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CONTENT_SUBMITTED_FOR_REVIEW",
      resourceType: "revision",
      resourceId: revision.id,
    },
  });
  return c.json(updated);
});

app.post("/api/v1/admin/content/:id/approve", async (c) => {
  const auth = await requirePermission(c, "content.approve");
  if ("denied" in auth) return auth.denied;
  const revision = await prisma.contentRevision.findFirst({
    where: { id: c.req.param("id"), status: "IN_REVIEW" },
  });
  if (!revision)
    return c.json(
      { error: "NOT_FOUND", message: "Content awaiting review was not found." },
      404,
    );
  const updated = await prisma.contentRevision.update({
    where: { id: revision.id },
    data: {
      status: "APPROVED",
      reviewerId: auth.userId,
      approvedAt: new Date(),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: auth.userId,
      action: "CONTENT_APPROVED",
      resourceType: "revision",
      resourceId: revision.id,
    },
  });
  return c.json(updated);
});

app.post("/api/v1/admin/content/:id/publish", async (c) => {
  const auth = await requirePermission(c, "content.publish");
  if ("denied" in auth) return auth.denied;
  const revision = await prisma.contentRevision.findFirst({
    where: { id: c.req.param("id"), status: "APPROVED" },
  });
  if (!revision)
    return c.json(
      {
        error: "NOT_FOUND",
        message: "Approved content revision was not found.",
      },
      404,
    );
  const now = new Date();
  await prisma.$transaction(async (transaction) => {
    switch (revision.contentType) {
      case "lesson": {
        const payload = lessonRevisionInput.parse(revision.payload);
        await transaction.lessonTranslation.upsert({
          where: {
            lessonId_locale: {
              lessonId: revision.contentId,
              locale: payload.locale,
            },
          },
          create: {
            lessonId: revision.contentId,
            locale: payload.locale,
            title: payload.title,
            introduction: payload.introduction ?? null,
            contentBlocks: payload.contentBlocks,
            keyTakeaway: payload.keyTakeaway ?? null,
          },
          update: {
            title: payload.title,
            introduction: payload.introduction ?? null,
            contentBlocks: payload.contentBlocks,
            keyTakeaway: payload.keyTakeaway ?? null,
          },
        });
        await transaction.lesson.update({
          where: { id: revision.contentId },
          data: { contentVersion: revision.version, status: "PUBLISHED" },
        });
        break;
      }
      case "module": {
        const payload = moduleRevisionInput.parse(revision.payload);
        await transaction.moduleTranslation.upsert({
          where: {
            moduleId_locale: {
              moduleId: revision.contentId,
              locale: payload.locale,
            },
          },
          create: {
            moduleId: revision.contentId,
            locale: payload.locale,
            title: payload.title,
            description: payload.description,
            objectives: payload.objectives,
          },
          update: {
            title: payload.title,
            description: payload.description,
            objectives: payload.objectives,
          },
        });
        await transaction.learningModule.update({
          where: { id: revision.contentId },
          data: { contentVersion: revision.version, status: "PUBLISHED" },
        });
        break;
      }
      case "course": {
        const payload = courseRevisionInput.parse(revision.payload);
        await transaction.courseTranslation.upsert({
          where: {
            courseId_locale: {
              courseId: revision.contentId,
              locale: payload.locale,
            },
          },
          create: {
            courseId: revision.contentId,
            locale: payload.locale,
            title: payload.title,
            description: payload.description,
          },
          update: { title: payload.title, description: payload.description },
        });
        await transaction.course.update({
          where: { id: revision.contentId },
          data: { contentVersion: revision.version, status: "PUBLISHED" },
        });
        break;
      }
      default:
        throw new Error(`Unsupported content type: ${revision.contentType}`);
    }
    await transaction.contentRevision.update({
      where: { id: revision.id },
      data: {
        status: "PUBLISHED",
        publisherId: auth.userId!,
        publishedAt: now,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: auth.userId!,
        action: "CONTENT_PUBLISHED",
        resourceType: revision.contentType,
        resourceId: revision.contentId,
        metadata: { revisionId: revision.id, version: revision.version },
      },
    });
  });
  return c.json({
    id: revision.id,
    status: "PUBLISHED",
    version: revision.version,
    publishedAt: now,
  });
});

app.get("/api/v1/sync/status", async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const [pending, lastProcessed] = await Promise.all([
    prisma.syncOperation.count({ where: { userId, status: "PENDING" } }),
    prisma.syncOperation.findFirst({
      where: { userId, status: "PROCESSED" },
      orderBy: { processedAt: "desc" },
      select: { processedAt: true },
    }),
  ]);
  return c.json({
    pending,
    lastProcessedAt: lastProcessed?.processedAt ?? null,
  });
});

app.post("/api/v1/sync", zValidator("json", syncInput), async (c) => {
  const userId = await requireUser(c);
  if (!userId)
    return c.json(
      { error: "UNAUTHORIZED", message: "Authentication required." },
      401,
    );
  const { operations } = c.req.valid("json");
  const results = [];
  for (const operation of operations) {
    const result = await prisma.$transaction(async (transaction) => {
      const inserted = await transaction.syncOperation.createMany({
        data: [
          {
            userId,
            operationId: operation.operationId,
            entityType: operation.entityType,
            entityId: operation.entityId,
            operationType: operation.operationType,
            payload: operation.payload,
            status: "PENDING",
            createdAt: new Date(operation.createdAt),
          },
        ],
        skipDuplicates: true,
      });
      if (inserted.count === 0)
        return {
          operationId: operation.operationId,
          status: "already_processed",
        };

      const now = new Date();
      const reject = async (reason: string) => {
        await transaction.syncOperation.update({
          where: {
            userId_operationId: { userId, operationId: operation.operationId },
          },
          data: {
            status: "FAILED",
            processedAt: now,
            payload: { ...operation.payload, rejectionReason: reason },
          },
        });
        return {
          operationId: operation.operationId,
          status: "rejected",
          reason,
        };
      };
      const markProcessed = async () => {
        await transaction.syncOperation.update({
          where: {
            userId_operationId: { userId, operationId: operation.operationId },
          },
          data: { status: "PROCESSED", processedAt: now },
        });
      };

      if (operation.entityType === "lesson_progress") {
        const isStageOperation = operation.operationType.startsWith("stage:");
        if (
          !["complete", "progress"].includes(operation.operationType) &&
          !isStageOperation
        ) {
          return reject("Unsupported lesson progress operation.");
        }
        const lesson = await transaction.lesson.findFirst({
          where: {
            id: operation.entityId,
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
        if (!lesson)
          return reject("The lesson is not available for progress updates.");
        if (isStageOperation) {
          const stageName = operation.operationType.slice("stage:".length);
          const parsedStage = z.enum(lessonStageNames).safeParse(stageName);
          if (
            !parsedStage.success ||
            operation.payload.stage !== parsedStage.data
          ) {
            return reject("The lesson stage is invalid.");
          }
          const reflection =
            parsedStage.data === "reflection"
            && typeof operation.payload.reflection === "string"
              ? operation.payload.reflection.slice(0, 5000)
              : undefined;
          const completed = await completeLessonStage(
            transaction,
            userId,
            lesson.id,
            parsedStage.data,
            now,
            reflection,
          );
          if (!completed.ok) return reject(completed.message);
          await markProcessed();
          return { operationId: operation.operationId, status: "processed" };
        }
        if (operation.operationType === "progress") {
          const position =
            typeof operation.payload.lastPosition === "number"
              ? Math.max(0, Math.trunc(operation.payload.lastPosition))
              : 0;
          await transaction.lessonProgress.upsert({
            where: { userId_lessonId: { userId, lessonId: lesson.id } },
            create: {
              userId,
              lessonId: lesson.id,
              status: "IN_PROGRESS",
              lastPosition: { offset: position },
            },
            update: {
              status: "IN_PROGRESS",
              lastPosition: { offset: position },
            },
          });
          await markProcessed();
          return { operationId: operation.operationId, status: "processed" };
        }
        await transaction.lessonProgress.upsert({
          where: { userId_lessonId: { userId, lessonId: lesson.id } },
          create: {
            userId,
            lessonId: lesson.id,
            status: "COMPLETED",
            completedStages: getLessonStages(lesson.quizzes.length > 0),
            completedAt: now,
          },
          update: {
            userId,
            status: "COMPLETED",
            completedStages: getLessonStages(lesson.quizzes.length > 0),
            completedAt: now,
          },
        });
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
            completionPercentage:
              lessonCount === 0
                ? 0
                : Math.round((completedCount / lessonCount) * 100),
            startedAt: now,
            completedAt: completedCount >= lessonCount ? now : null,
          },
          update: {
            status: completedCount >= lessonCount ? "COMPLETED" : "IN_PROGRESS",
            completionPercentage:
              lessonCount === 0
                ? 0
                : Math.round((completedCount / lessonCount) * 100),
            completedAt: completedCount >= lessonCount ? now : null,
          },
        });
        await markProcessed();
        await transaction.userActivity.create({
          data: {
            userId,
            activityType: "LESSON_COMPLETED",
            entityId: lesson.id,
            occurredAt: now,
          },
        });
        return { operationId: operation.operationId, status: "processed" };
      }

      if (operation.entityType === "reflection") {
        const reflectionDate =
          typeof operation.payload.reflectionDate === "string"
            ? operation.payload.reflectionDate
            : null;
        if (!reflectionDate || !/^\d{4}-\d{2}-\d{2}$/.test(reflectionDate)) {
          return reject("A reflection date in YYYY-MM-DD format is required.");
        }
        const date = new Date(`${reflectionDate}T00:00:00.000Z`);
        if (Number.isNaN(date.getTime()))
          return reject("The reflection date is invalid.");
        const text = (value: unknown) =>
          typeof value === "string" ? value.slice(0, 2000) : null;
        const mood =
          typeof operation.payload.mood === "number"
            ? Math.min(5, Math.max(1, Math.trunc(operation.payload.mood)))
            : null;
        await transaction.dailyReflection.upsert({
          where: { userId_reflectionDate: { userId, reflectionDate: date } },
          create: {
            userId,
            reflectionDate: date,
            mood,
            proudOf: text(operation.payload.proudOf),
            challenges: text(operation.payload.challenges),
            tomorrowIntention:
              text(operation.payload.tomorrowIntention)?.slice(0, 1000) ?? null,
          },
          update: {
            mood,
            proudOf: text(operation.payload.proudOf),
            challenges: text(operation.payload.challenges),
            tomorrowIntention:
              text(operation.payload.tomorrowIntention)?.slice(0, 1000) ?? null,
          },
        });
        await markProcessed();
        return { operationId: operation.operationId, status: "processed" };
      }

      if (operation.entityType === "focus_session") {
        if (operation.operationType !== "complete")
          return reject("Only completed focus sessions can be synced.");
        const parsed = z
          .object({
            plannedDuration: z.number().int().min(1).max(180),
            elapsedSeconds: z.number().int().min(0).max(10800),
            taskDescription: z.string().trim().max(240).nullable().optional(),
            startedAt: z.string().datetime(),
          })
          .safeParse(operation.payload);
        if (!parsed.success)
          return reject("Focus session details are invalid.");
        const existing = await transaction.focusSession.findUnique({
          where: { id: operation.entityId },
          select: { userId: true },
        });
        if (existing && existing.userId !== userId)
          return reject("A focus session with this identifier is unavailable.");
        const elapsedSeconds = parsed.data.elapsedSeconds;
        await transaction.focusSession.upsert({
          where: { id: operation.entityId },
          create: {
            id: operation.entityId,
            userId,
            plannedDuration: parsed.data.plannedDuration,
            taskDescription: parsed.data.taskDescription ?? null,
            actualDuration: Math.round(elapsedSeconds / 60),
            status: "COMPLETED",
            startedAt: new Date(parsed.data.startedAt),
            elapsedSeconds,
            completedAt: now,
          },
          update: {
            status: "COMPLETED",
            actualDuration: Math.round(elapsedSeconds / 60),
            elapsedSeconds,
            completedAt: now,
            lastResumedAt: null,
          },
        });
        await transaction.userActivity.create({
          data: {
            userId,
            activityType: "FOCUS_SESSION_COMPLETED",
            entityId: operation.entityId,
            occurredAt: now,
          },
        });
        await markProcessed();
        return { operationId: operation.operationId, status: "processed" };
      }

      if (operation.entityType === "habit_entry") {
        if (operation.operationType !== "complete")
          return reject("Unsupported habit operation.");
        const entryDate =
          typeof operation.payload.entryDate === "string"
            ? operation.payload.entryDate
            : null;
        if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
          return reject(
            "A habit check-in date in YYYY-MM-DD format is required.",
          );
        }
        const habit = await transaction.habit.findFirst({
          where: { id: operation.entityId, userId, status: "ACTIVE" },
          select: { id: true },
        });
        if (!habit) return reject("The active habit could not be found.");
        const notes =
          typeof operation.payload.notes === "string"
            ? operation.payload.notes.slice(0, 500)
            : undefined;
        await transaction.habitEntry.upsert({
          where: {
            habitId_entryDate: {
              habitId: habit.id,
              entryDate: new Date(`${entryDate}T00:00:00.000Z`),
            },
          },
          create: {
            habitId: habit.id,
            userId,
            entryDate: new Date(`${entryDate}T00:00:00.000Z`),
            notes,
          },
          update: { completedAt: now, notes },
        });
        await markProcessed();
        return { operationId: operation.operationId, status: "processed" };
      }

      if (operation.entityType === "quiz_attempt") {
        if (operation.operationType !== "complete")
          return reject("Unsupported quiz attempt operation.");
        const parsed = z
          .object({
            quizId: z.string().uuid(),
            answers: z.array(syncQuizAnswerInput).min(1).max(100),
          })
          .safeParse(operation.payload);
        if (!parsed.success) return reject("Quiz attempt details are invalid.");
        const existingAttempt = await transaction.quizAttempt.findUnique({
          where: { id: operation.entityId },
          select: { userId: true },
        });
        if (existingAttempt) {
          if (existingAttempt.userId !== userId)
            return reject(
              "A quiz attempt with this identifier is unavailable.",
            );
          await markProcessed();
          return {
            operationId: operation.operationId,
            status: "already_processed",
          };
        }
        const quiz = await transaction.quiz.findFirst({
          where: {
            id: parsed.data.quizId,
            status: "PUBLISHED",
            lesson: {
              status: "PUBLISHED",
              module: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
            },
          },
          include: {
            lesson: { select: { id: true, moduleId: true, order: true } },
            questions: {
              orderBy: { order: "asc" },
              include: {
                translations: true,
                options: { include: { translations: true } },
              },
            },
          },
        });
        if (!quiz) return reject("The published quiz could not be found.");
        const [lessonProgress, earlierIncompleteLesson] = await Promise.all([
          transaction.lessonProgress.findUnique({
            where: { userId_lessonId: { userId, lessonId: quiz.lesson.id } },
          }),
          transaction.lesson.findFirst({
            where: {
              moduleId: quiz.lesson.moduleId,
              status: "PUBLISHED",
              order: { lt: quiz.lesson.order },
              progress: { none: { userId, status: "COMPLETED" } },
            },
            select: { id: true },
          }),
        ]);
        const completedStages =
          lessonProgress?.status === "COMPLETED"
            ? getLessonStages(true)
            : (lessonProgress?.completedStages ?? []);
        if (
          earlierIncompleteLesson ||
          !isLessonStageUnlocked("quiz", completedStages, true)
        ) {
          return reject(
            "Complete the previous lesson cards before the knowledge check.",
          );
        }
        const graded = gradeQuiz(
          quizQuestionRecords(quiz.questions),
          parsed.data.answers,
          quiz.passingScore,
        );
        if (!graded.ok) return reject(graded.reason);
        const answerInputById = new Map(
          parsed.data.answers.map((answer) => [answer.questionId, answer]),
        );
        await transaction.quizAttempt.create({
          data: {
            id: operation.entityId,
            userId,
            quizId: quiz.id,
            quizVersion: quiz.version,
            status: "COMPLETED",
            score: graded.grade.score,
            questionOrder: quiz.questions.map((question) => question.id),
            startedAt: new Date(operation.createdAt),
            completedAt: now,
            answers: {
              create: graded.grade.answers.map((answer) => {
                const input = answerInputById.get(answer.questionId);
                return {
                  questionId: answer.questionId,
                  selectedOptions: input?.selfAssessment
                    ? [input.selfAssessment]
                    : (input?.selectedOptionIds ?? []),
                  isCorrect: answer.isCorrect,
                  pointsAwarded: answer.pointsAwarded,
                };
              }),
            },
          },
        });
        await transaction.userActivity.create({
          data: {
            userId,
            activityType: "QUIZ_COMPLETED",
            entityId: quiz.id,
            metadata: {
              score: graded.grade.score,
              passed: graded.grade.passed,
              quizVersion: quiz.version,
              offline: true,
            },
            occurredAt: now,
          },
        });
        const stageResult = await completeLessonStage(
          transaction,
          userId,
          quiz.lesson.id,
          "quiz",
          now,
        );
        if (!stageResult.ok) return reject(stageResult.message);
        await markProcessed();
        return { operationId: operation.operationId, status: "processed" };
      }

      return reject("Unsupported sync operation.");
    });
    results.push(result);
  }
  return c.json({ results });
});

app.route("/", authRecoveryRoutes);
app.route("/", assessmentRoutes);
app.route("/", notificationRoutes);
app.route("/", learningPathRoutes);
app.route("/", analyticsRoutes);

export { app };
