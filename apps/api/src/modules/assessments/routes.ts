import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../../db.js";
import { requireUser } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rate-limit.js";
import { normalizeLocale, translationFor } from "../../shared/translations.js";
import { readPagination } from "../../shared/pagination.js";
import type { Variables } from "../../types.js";
import {
  buildRecommendations,
  buildStrengths,
  computeDimensionResults,
  parseScoringConfiguration,
  type DimensionResult,
} from "./scoring.js";

const assessmentRoutes = new Hono<{ Variables: Variables }>();

const questionInclude = {
  translations: true,
  options: { orderBy: { order: "asc" as const }, include: { translations: true } },
};

function assessmentPayload(
  assessment: {
    id: string;
    title: string;
    description: string;
    assessmentType: string;
    version: number;
    publishedAt: Date | null;
    sections: Array<{
      id: string;
      key: string | null;
      title: string;
      description: string | null;
      order: number;
      translations: Array<{ locale: string; title: string; description: string | null }>;
      questions: Array<{
        id: string;
        questionKey: string;
        questionType: string;
        isRequired: boolean;
        order: number;
        translations: Array<{ locale: string; questionText: string; helpText: string | null }>;
        options: Array<{
          id: string;
          optionKey: string;
          order: number;
          translations: Array<{ locale: string; label: string }>;
        }>;
      }>;
    }>;
  },
  locale: "am" | "en",
) {
  return {
    id: assessment.id,
    title: assessment.title,
    description: assessment.description,
    assessmentType: assessment.assessmentType,
    version: assessment.version,
    publishedAt: assessment.publishedAt,
    sections: assessment.sections.map((section) => {
      const localizedSection = translationFor(section.translations, locale).translation;
      return {
        id: section.id,
        key: section.key,
        title: localizedSection?.title ?? section.title,
        description: localizedSection?.description ?? section.description,
        order: section.order,
        questions: section.questions.map((question) => ({
          id: question.id,
          questionKey: question.questionKey,
          questionType: question.questionType,
          order: question.order,
          canSkip: !question.isRequired,
          ...translationFor(question.translations, locale),
          options: question.options.map((option) => ({
            id: option.id,
            optionKey: option.optionKey,
            order: option.order,
            ...translationFor(option.translations, locale),
          })),
        })),
      };
    }),
  };
}

assessmentRoutes.get("/api/v1/assessments", async (c) => {
  const locale = normalizeLocale(c.req.query("locale"));
  const assessments = await prisma.assessmentDefinition.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ assessmentType: "asc" }, { version: "desc" }],
    include: {
      _count: { select: { sections: true } },
      sections: { orderBy: { order: "asc" }, include: { _count: { select: { questions: true } } } },
    },
  });
  const latestByType = new Map<string, (typeof assessments)[number]>();
  for (const assessment of assessments) {
    if (!latestByType.has(assessment.assessmentType)) latestByType.set(assessment.assessmentType, assessment);
  }
  return c.json([...latestByType.values()].map((assessment) => ({
    id: assessment.id,
    title: assessment.title,
    description: assessment.description,
    assessmentType: assessment.assessmentType,
    version: assessment.version,
    publishedAt: assessment.publishedAt,
    questionCount: assessment.sections.reduce((total, section) => total + section._count.questions, 0),
    locale,
  })));
});

assessmentRoutes.get("/api/v1/assessments/:id", async (c) => {
  const locale = normalizeLocale(c.req.query("locale"));
  const assessment = await prisma.assessmentDefinition.findFirst({
    where: { id: c.req.param("id"), status: "PUBLISHED" },
    include: {
      sections: {
        orderBy: { order: "asc" },
        include: {
          translations: true,
          questions: { orderBy: { order: "asc" }, include: questionInclude },
        },
      },
    },
  });
  if (!assessment) return c.json({ error: "NOT_FOUND", message: "Published assessment not found." }, 404);
  return c.json(assessmentPayload(assessment, locale));
});

const responsesInput = z.object({
  responses: z.array(z.object({
    questionId: z.string().uuid(),
    optionKey: z.string().trim().min(1).max(80).nullable().optional(),
    skipped: z.boolean().optional(),
  })).min(1).max(100),
});

async function loadAttemptForUser(attemptId: string, userId: string) {
  return prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, userId },
    include: {
      assessment: {
        include: {
          sections: {
            orderBy: { order: "asc" },
            include: {
              translations: true,
              questions: { orderBy: { order: "asc" }, include: questionInclude },
            },
          },
        },
      },
      responses: true,
      result: true,
      impacts: true,
    },
  });
}

async function buildResults(attemptId: string, userId: string, locale: "am" | "en") {
  const attempt = await loadAttemptForUser(attemptId, userId);
  if (!attempt || !attempt.result) return null;
  const configuration = parseScoringConfiguration(attempt.assessment.scoringConfiguration);
  const questions = attempt.assessment.sections.flatMap((section) => section.questions.map((question) => ({
    id: question.id,
    questionKey: question.questionKey,
    sectionKey: section.key,
    order: question.order,
  })));
  const dimensions = computeDimensionResults(
    configuration,
    questions,
    attempt.responses.map((response) => ({
      questionId: response.questionId,
      score: response.score,
      answer: response.answer,
    })),
    locale,
  );
  const [goals, modules, activeRecommendations, profile] = await Promise.all([
    prisma.userGoal.findMany({ where: { userId }, include: { goal: true }, orderBy: { priority: "asc" } }),
    prisma.learningModule.findMany({
      where: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
      include: { translations: true },
    }),
    prisma.recommendation.findMany({
      where: { userId, status: "ACTIVE", targetType: "module" },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.userProfile.findUnique({ where: { userId } }),
  ]);
  void profile;
  const moduleRows = modules.map((module) => ({
    id: module.id,
    slug: module.slug,
    title: translationFor(module.translations, locale).translation?.title ?? module.slug,
  }));

  const storedImpact = Array.isArray(attempt.result.functionalImpact)
    ? attempt.result.functionalImpact.filter((item) => typeof item === "object" && item !== null) as Array<Record<string, unknown>>
    : [];
  const storedContext = typeof attempt.result.contextualInformation === "object" && attempt.result.contextualInformation !== null
    ? attempt.result.contextualInformation as Record<string, unknown>
    : {};

  return {
    attemptId: attempt.id,
    assessmentId: attempt.assessmentId,
    assessmentVersion: attempt.assessmentVersion,
    assessmentTitle: attempt.assessment.title,
    status: attempt.status,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    dimensions,
    functionalImpact: storedImpact,
    context: storedContext,
    strengths: buildStrengths(dimensions, locale),
    goals: goals.map((goal) => ({ key: goal.goal.key, name: goal.goal.name, priority: goal.priority })),
    recommendations: activeRecommendations.flatMap((recommendation) => {
      const module = moduleRows.find((item) => item.id === recommendation.targetId);
      return module ? [{ reason: recommendation.reason, priority: recommendation.priority, module }] : [];
    }),
    guidance: locale === "am" ? {
      title: "ስለ ቀጣይ እርምጃ",
      body: "የትኩረት ችግሮች ብዙ መንስኤዎች ሊኖራቸው ይችላሉ፤ የሕክምና፣ የእንቅልፍ፣ የጭንቀት ወይም የአካባቢ ሁኔታዎች ጨምሮ። ይህ ነጸብራቅ ምርመራ አይደለም።",
      professional: "ችግሮቹ በትምህርት፣ በሥራ ወይም በግንኙነት ላይ ተደጋግመው ከቀጠሉ፣ ብቁ የሆነ የጤና ባለሙያ ማማከር ጠቃሚ ነው። ADHD ምርመራ ማድረግ የሚችለው ብቁ ባለሙያ ብቻ ነው።",
      urgent: "የእራስን ጉዳት ወይም የአደጋ ስሜት ካለዎት ወዲያውኑ የአካባቢ የድንገተኛ አገልግሎት ይደውሉ።",
    } : {
      title: "About next steps",
      body: "Attention difficulties can have many causes, including health, sleep, stress, or environment. This reflection is not a diagnosis.",
      professional: "If difficulties persist across school, work, or relationships, speaking with a qualified healthcare professional can help. Only a qualified professional can assess and diagnose ADHD.",
      urgent: "If you feel at risk of harming yourself or someone else, contact local emergency services immediately.",
    },
    disclaimer: locale === "am"
      ? "ይህ የራስ-ነጸብራቅ መሣሪያ ነው፣ የተረጋገጠ ክሊኒካዊ ምርመራ አይደለም። ውጤቶቹ ምርመራ ወይም ሕክምና አይሰጡም።"
      : "This is a self-reflection tool, not a validated clinical assessment. Results do not provide a diagnosis or treatment.",
  };
}

assessmentRoutes.get("/api/v1/users/me/assessment-attempts", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const page = readPagination(c, { defaultLimit: 20, maxLimit: 100 });
  if (page instanceof Response) return page;
  return c.json(await prisma.assessmentAttempt.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: page.limit,
    skip: page.offset,
    include: {
      assessment: { select: { title: true, version: true } },
      result: { select: { inattentionScore: true, hyperactivityScore: true, emotionalRegulationScore: true, calculatedAt: true } },
    },
  }));
});

assessmentRoutes.post(
  "/api/v1/assessments/:id/attempts",
  rateLimit({ windowMs: 60_000, max: 20 }),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
    const assessment = await prisma.assessmentDefinition.findFirst({
      where: { id: c.req.param("id"), status: "PUBLISHED" },
      select: { id: true, version: true },
    });
    if (!assessment) return c.json({ error: "NOT_FOUND", message: "Published assessment not found." }, 404);

    const [profile, consent] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId }, select: { dateOfBirth: true, preferredLanguage: true } }),
      prisma.consentRecord.findFirst({
        where: { userId, consentType: "sensitive_assessment", granted: true, withdrawnAt: null },
        orderBy: { grantedAt: "desc" },
      }),
    ]);
    if (!consent) {
      return c.json({
        error: "CONSENT_REQUIRED",
        message: "Explicit consent is required before starting a self-reflection assessment.",
      }, 403);
    }
    const isMinor = profile?.dateOfBirth
      ? new Date().getFullYear() - profile.dateOfBirth.getFullYear() < 18
      : false;
    if (isMinor) {
      const guardianConsent = await prisma.consentRecord.findFirst({
        where: { userId, consentType: "guardian_assessment", granted: true, withdrawnAt: null },
      });
      if (!guardianConsent) {
        return c.json({
          error: "GUARDIAN_CONSENT_REQUIRED",
          message: "A guardian consent record is required before a learner under 18 can start the assessment.",
        }, 403);
      }
    }

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        userId,
        assessmentId: assessment.id,
        assessmentVersion: assessment.version,
        status: "IN_PROGRESS",
      },
    });
    return c.json(attempt, 201);
  },
);

assessmentRoutes.get("/api/v1/assessment-attempts/:id", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const locale = normalizeLocale(c.req.query("locale"));
  const attempt = await loadAttemptForUser(c.req.param("id"), userId);
  if (!attempt) return c.json({ error: "NOT_FOUND", message: "Assessment attempt not found." }, 404);
  return c.json({
    id: attempt.id,
    status: attempt.status,
    assessmentVersion: attempt.assessmentVersion,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    assessment: assessmentPayload(attempt.assessment, locale),
    answeredQuestionIds: attempt.responses.map((response) => response.questionId),
    completed: attempt.status === "COMPLETED",
  });
});

assessmentRoutes.post("/api/v1/assessment-attempts/:id/responses", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const parsed = responsesInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({
      error: "VALIDATION_ERROR",
      message: "Assessment responses are invalid.",
      details: parsed.error.issues.map(({ path, message }) => ({ path, message })),
    }, 400);
  }
  const attempt = await loadAttemptForUser(c.req.param("id"), userId);
  if (!attempt) return c.json({ error: "NOT_FOUND", message: "Assessment attempt not found." }, 404);
  if (attempt.status !== "IN_PROGRESS") {
    return c.json({ error: "ATTEMPT_COMPLETED", message: "Completed attempts cannot be changed." }, 409);
  }
  const questions = new Map(attempt.assessment.sections.flatMap((section) =>
    section.questions.map((question) => [question.id, question] as const)));
  const seen = new Set<string>();
  for (const response of parsed.data.responses) {
    if (seen.has(response.questionId)) {
      return c.json({ error: "DUPLICATE_RESPONSE", message: "Each question may appear once per submission." }, 400);
    }
    seen.add(response.questionId);
    const question = questions.get(response.questionId);
    if (!question) {
      return c.json({ error: "INVALID_QUESTION", message: "A response does not belong to this assessment." }, 400);
    }
    if (response.skipped && question.isRequired) {
      return c.json({ error: "QUESTION_REQUIRED", message: "A required question cannot be skipped." }, 400);
    }
    if (response.optionKey) {
      const option = question.options.find((item) => item.optionKey === response.optionKey);
      if (!option) {
        return c.json({ error: "INVALID_OPTION", message: "An answer option is not valid for its question." }, 400);
      }
    }
  }

  await prisma.$transaction(parsed.data.responses.map((response) => {
    const question = questions.get(response.questionId);
    const option = response.optionKey
      ? question?.options.find((item) => item.optionKey === response.optionKey)
      : undefined;
    return prisma.assessmentResponse.upsert({
      where: { attemptId_questionId: { attemptId: attempt.id, questionId: response.questionId } },
      create: {
        attemptId: attempt.id,
        questionId: response.questionId,
        answer: response.skipped
          ? { skipped: true }
          : { optionKey: response.optionKey ?? null },
        score: option?.score ?? 0,
      },
      update: {
        answer: response.skipped
          ? { skipped: true }
          : { optionKey: response.optionKey ?? null },
        score: option?.score ?? 0,
      },
    });
  }));

  const saved = await prisma.assessmentResponse.findMany({ where: { attemptId: attempt.id } });
  return c.json({
    attemptId: attempt.id,
    saved: saved.length,
    responses: saved.map((response) => ({
      questionId: response.questionId,
      score: response.score,
      answer: response.answer,
    })),
  });
});

assessmentRoutes.post(
  "/api/v1/assessment-attempts/:id/complete",
  rateLimit({ windowMs: 60_000, max: 20 }),
  async (c) => {
    const userId = await requireUser(c);
    if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
    const locale = normalizeLocale(c.req.query("locale"));
    const attempt = await loadAttemptForUser(c.req.param("id"), userId);
    if (!attempt) return c.json({ error: "NOT_FOUND", message: "Assessment attempt not found." }, 404);
    if (attempt.status === "COMPLETED") {
      const results = await buildResults(attempt.id, userId, locale);
      return c.json(results);
    }
    const questions = attempt.assessment.sections.flatMap((section) =>
      section.questions.map((question) => ({ ...question, sectionKey: section.key })));
    const responseByQuestion = new Map(attempt.responses.map((response) => [response.questionId, response]));
    const missingRequired = questions.filter((question) => question.isRequired && !responseByQuestion.has(question.id));
    if (missingRequired.length > 0) {
      return c.json({
        error: "RESPONSES_INCOMPLETE",
        message: "Answer every required reflection question before finishing.",
        missingQuestionIds: missingRequired.map((question) => question.id),
      }, 400);
    }

    const configuration = parseScoringConfiguration(attempt.assessment.scoringConfiguration);
    const scorableQuestions = questions.map((question) => ({
      id: question.id,
      questionKey: question.questionKey,
      sectionKey: question.sectionKey,
      order: question.order,
    }));
    const dimensions = computeDimensionResults(
      configuration,
      scorableQuestions,
      attempt.responses.map((response) => ({ questionId: response.questionId, score: response.score, answer: response.answer })),
      locale,
    );
    const dimensionByKey = new Map(dimensions.map((dimension) => [dimension.key, dimension]));

    const functionalQuestions = configuration.functionalImpactSectionKey
      ? questions.filter((question) => question.sectionKey === configuration.functionalImpactSectionKey)
      : [];
    const functionalImpact = functionalQuestions.map((question) => {
      const response = responseByQuestion.get(question.id);
      const selected = response && typeof response.answer === "object" && response.answer !== null
        ? (response.answer as Record<string, unknown>).optionKey
        : null;
      const option = question.options.find((item) => item.optionKey === selected);
      return {
        domain: question.questionKey,
        impactLevel: response?.score ?? 0,
        description: option ? translationFor(option.translations, locale).translation?.label ?? null : null,
      };
    });

    const contextQuestions = configuration.contextSectionKey
      ? questions.filter((question) => question.sectionKey === configuration.contextSectionKey)
      : [];
    const contextualInformation: Record<string, { optionKey: string | null; label: string | null; skipped: boolean }> = {};
    for (const question of contextQuestions) {
      const response = responseByQuestion.get(question.id);
      const answer = response && typeof response.answer === "object" && response.answer !== null
        ? response.answer as Record<string, unknown>
        : {};
      const optionKey = typeof answer.optionKey === "string" ? answer.optionKey : null;
      const option = question.options.find((item) => item.optionKey === optionKey);
      contextualInformation[question.questionKey] = {
        optionKey,
        label: option ? translationFor(option.translations, locale).translation?.label ?? null : null,
        skipped: answer.skipped === true || !response,
      };
    }

    const [goalRows, moduleRows, profile] = await Promise.all([
      prisma.userGoal.findMany({ where: { userId }, include: { goal: true }, orderBy: { priority: "asc" } }),
      prisma.learningModule.findMany({
        where: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
        include: { translations: true },
      }),
      prisma.userProfile.findUnique({ where: { userId }, select: { preferredLanguage: true } }),
    ]);
    const modules = moduleRows.map((module) => ({
      id: module.id,
      slug: module.slug,
      title: translationFor(module.translations, locale).translation?.title ?? module.slug,
    }));
    const recommendations = buildRecommendations({
      goals: goalRows.map((goal) => ({ key: goal.goal.key, priority: goal.priority })),
      dimensions,
      modules,
      locale,
    });
    const summary = locale === "am"
      ? "ውጤቶቹ የራስ-ሪፖርት የትኩረት፣ የእንቅስቃሴና የስሜት ማስተናገድ ልምዶችን ይገልጻሉ። እነዚህ ነጥቦች ምርመራ አይደሉም።"
      : "These results describe self-reported attention, activity, and emotional-regulation experiences. They are not a diagnosis.";
    const now = new Date();

    await prisma.$transaction(async (transaction) => {
      const result = await transaction.assessmentResult.upsert({
        where: { attemptId: attempt.id },
        create: {
          attemptId: attempt.id,
          inattentionScore: dimensionByKey.get("inattention")?.score ?? 0,
          hyperactivityScore: dimensionByKey.get("hyperactivity")?.score ?? 0,
          emotionalRegulationScore: dimensionByKey.get("emotional")?.score ?? 0,
          functionalImpact,
          contextualInformation,
          recommendationSummary: summary,
        },
        update: {
          inattentionScore: dimensionByKey.get("inattention")?.score ?? 0,
          hyperactivityScore: dimensionByKey.get("hyperactivity")?.score ?? 0,
          emotionalRegulationScore: dimensionByKey.get("emotional")?.score ?? 0,
          functionalImpact,
          contextualInformation,
          recommendationSummary: summary,
          calculatedAt: now,
        },
      });
      await transaction.functionalImpact.deleteMany({ where: { attemptId: attempt.id } });
      if (functionalImpact.length > 0) {
        await transaction.functionalImpact.createMany({
          data: functionalImpact.map((impact) => ({
            attemptId: attempt.id,
            resultId: result.id,
            domain: impact.domain,
            impactLevel: impact.impactLevel,
            description: impact.description,
          })),
        });
      }
      await transaction.assessmentAttempt.update({
        where: { id: attempt.id },
        data: { status: "COMPLETED", completedAt: now },
      });
      await transaction.recommendation.updateMany({
        where: { userId, status: "ACTIVE", targetType: "module" },
        data: { status: "REPLACED" },
      });
      for (const recommendation of recommendations) {
        await transaction.recommendation.upsert({
          where: {
            userId_targetType_targetId: {
              userId,
              targetType: "module",
              targetId: recommendation.targetId,
            },
          },
          create: {
            userId,
            targetType: "module",
            targetId: recommendation.targetId,
            reason: recommendation.reason,
            priority: recommendation.priority,
            status: "ACTIVE",
          },
          update: {
            reason: recommendation.reason,
            priority: recommendation.priority,
            status: "ACTIVE",
          },
        });
      }
      await transaction.userActivity.create({
        data: {
          userId,
          activityType: "ASSESSMENT_COMPLETED",
          entityId: attempt.id,
          metadata: { assessmentVersion: attempt.assessmentVersion },
          occurredAt: now,
        },
      });
    });

    void profile;
    const results = await buildResults(attempt.id, userId, locale);
    return c.json(results);
  },
);

assessmentRoutes.get("/api/v1/assessment-attempts/:id/results", async (c) => {
  const userId = await requireUser(c);
  if (!userId) return c.json({ error: "UNAUTHORIZED", message: "Authentication required." }, 401);
  const locale = normalizeLocale(c.req.query("locale"));
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { id: c.req.param("id"), userId, status: "COMPLETED" },
    select: { id: true },
  });
  if (!attempt) return c.json({ error: "NOT_FOUND", message: "Completed assessment attempt not found." }, 404);
  const results = await buildResults(attempt.id, userId, locale);
  if (!results) return c.json({ error: "NOT_FOUND", message: "Assessment results not found." }, 404);
  return c.json(results);
});

export async function localizedRecommendationReasons(userId: string, locale: "am" | "en") {
  const [goals, modules, attempt] = await Promise.all([
    prisma.userGoal.findMany({ where: { userId }, include: { goal: true }, orderBy: { priority: "asc" } }),
    prisma.learningModule.findMany({
      where: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
      include: { translations: true },
    }),
    prisma.assessmentAttempt.findFirst({
      where: { userId, status: "COMPLETED", result: { isNot: null } },
      orderBy: { completedAt: "desc" },
      include: {
        assessment: { include: { sections: { include: { questions: true } } } },
        responses: true,
        result: true,
      },
    }),
  ]);
  const dimensions = attempt?.result
    ? computeDimensionResults(
        parseScoringConfiguration(attempt.assessment.scoringConfiguration),
        attempt.assessment.sections.flatMap((section) => section.questions.map((question) => ({
          id: question.id,
          questionKey: question.questionKey,
          sectionKey: section.key,
          order: question.order,
        }))),
        attempt.responses.map((response) => ({
          questionId: response.questionId,
          score: response.score,
          answer: response.answer,
        })),
        locale,
      )
    : [];
  const moduleRows = modules.map((module) => ({
    id: module.id,
    slug: module.slug,
    title: translationFor(module.translations, locale).translation?.title ?? module.slug,
  }));
  const reasons = new Map<string, string>();
  for (const recommendation of buildRecommendations({
    goals: goals.map((goal) => ({ key: goal.goal.key, priority: goal.priority })),
    dimensions,
    modules: moduleRows,
    locale,
  })) {
    reasons.set(recommendation.targetId, recommendation.reason);
  }
  return reasons;
}

export { assessmentRoutes };
export type { DimensionResult };
