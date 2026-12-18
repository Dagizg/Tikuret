import { describe, expect, it } from "vitest";
import {
  moduleCardFlowInputSchema,
  moduleFlowCardSchema,
  normalizeModuleCard,
  registerSchema,
  resolveModuleCardContent,
} from "@tikuret/contracts";
import { app } from "./app.js";

describe("shared registration validation", () => {
  it("accepts valid registration data", () => {
    expect(registerSchema.parse({
      email: "learner@example.com",
      password: "secure-passphrase",
      displayName: "Learner",
      preferredLanguage: "am",
    }).preferredLanguage).toBe("am");
  });

  describe("API route registration", () => {
    it("returns API links from the root route", async () => {
      const response = await app.request("/");
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        name: "Tikuret API",
        health: "/health",
        openapi: "/api/v1/openapi.json",
      });
    });

    it.each([
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:8081",
      "http://127.0.0.1:8081",
    ])(
      "allows the local CMS origin %s",
      async (origin) => {
        const response = await app.request("/api/v1/auth/login", {
          method: "OPTIONS",
          headers: {
            origin,
            "access-control-request-method": "POST",
            "access-control-request-headers": "content-type",
          },
        });
        expect(response.headers.get("access-control-allow-origin")).toBe(origin);
      },
    );

    it("keeps authenticated user endpoints available before loading goals", async () => {
      const response = await app.request("/api/v1/users/me");
      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toMatchObject({ error: "UNAUTHORIZED" });

      const stage = await app.request(
        "/api/v1/progress/lessons/not-a-lesson/stages/reading/complete",
        { method: "POST" },
      );
      expect(stage.status).toBe(401);
    });

    it("requires at least one goal and accepts a valid one-goal payload shape", async () => {
      const empty = await app.request("/api/v1/users/me/goals", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ goals: [] }),
      });
      expect(empty.status).toBe(400);

      const oneGoal = await app.request("/api/v1/users/me/goals", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          goals: [{ goalId: "7f8e98e1-9387-4a77-9d30-510da594f82f", priority: 1 }],
        }),
      });
      expect(oneGoal.status).toBe(401);
    });

    it.each([
      ["GET", "/api/v1/admin/modules"],
      ["GET", "/api/v1/admin/topics"],
      ["POST", "/api/v1/admin/topics"],
      ["PATCH", "/api/v1/admin/topics/not-a-topic"],
      ["PATCH", "/api/v1/admin/topics/not-a-topic/settings"],
      ["DELETE", "/api/v1/admin/topics/not-a-topic"],
      ["GET", "/api/v1/admin/lessons"],
      ["GET", "/api/v1/admin/quizzes"],
      ["GET", "/api/v1/admin/assessments"],
      ["GET", "/api/v1/admin/editors"],
      ["GET", "/api/v1/admin/media"],
      ["GET", "/api/v1/admin/content/revisions"],
      ["PATCH", "/api/v1/admin/courses/not-a-course/settings"],
      ["POST", "/api/v1/admin/quizzes"],
      ["PATCH", "/api/v1/admin/quizzes/not-a-quiz"],
      ["DELETE", "/api/v1/admin/quizzes/not-a-quiz"],
      ["POST", "/api/v1/admin/assessments"],
      ["PUT", "/api/v1/admin/modules/not-a-module/card-flow"],
    ])("protects the CMS endpoint %s %s", async (method, path) => {
      const response = await app.request(path, {
        method,
        headers: { "content-type": "application/json" },
        body: method === "GET" ? undefined : "{}",
      });
      expect(response.status).toBe(401);
    });
  });

  it("rejects short passwords", () => {
    expect(() => registerSchema.parse({
      email: "learner@example.com",
      password: "short",
      displayName: "Learner",
    })).toThrow();
  });
});

const cardId = "5f2e5f74-7d4d-4c9c-9e7a-4a2f8e1b0c11";
const lessonId = "c5a2e2b6-93c5-4c4a-b7a4-0c2f4f6c9d21";
const quizId = "9b3a4f80-5b7c-4f6e-9b3f-1c0d2e3f4a55";

const localizedCard = {
  id: cardId,
  type: "REFLECTION" as const,
  title: "Reflection",
  description: "What helped you start today?",
  translations: [
    { locale: "am" as const, title: "ራስ-ነጸብራቅ", description: "ዛሬ ምን ረዳዎት?" },
    { locale: "en" as const, title: "Reflection", description: "What helped you start today?" },
  ],
};

describe("module card flow contracts", () => {
  it("accepts the four card categories with localized content and references", () => {
    const parsed = moduleCardFlowInputSchema.parse({
      cards: [
        {
          id: "0f5e2b5f-6a7c-4a3f-8ad4-342c9b1d0a01",
          type: "LESSON",
          title: "Lesson",
          description: "Start here",
          lessonId,
        },
        localizedCard,
        {
          id: "6a7d3e4c-2b1f-4a9e-8c7d-5e4f3a2b1c02",
          type: "BRAIN_HACK",
          title: "Brain Hack",
          description: "Put the phone in another room.",
          translations: [
            { locale: "am", title: "ብልህ ስልት", description: "ስልኩን በሌላ ክፍል ያድርጉ።" },
            { locale: "en", title: "Brain Hack", description: "Put the phone in another room." },
          ],
        },
        {
          id: "8c9e4f5d-3a2b-4c1d-9e8f-7a6b5c4d3e03",
          type: "QUIZ",
          title: "Quiz",
          description: "",
          quizId,
        },
      ],
    });
    expect(parsed.cards.map((card) => card.type)).toEqual([
      "LESSON",
      "REFLECTION",
      "BRAIN_HACK",
      "QUIZ",
    ]);
  });

  it("rejects duplicate card ids and missing references or prompts", () => {
    expect(
      moduleCardFlowInputSchema.safeParse({
        cards: [
          { id: cardId, type: "LESSON", title: "One", description: "", lessonId },
          { id: cardId, type: "LESSON", title: "Two", description: "", lessonId },
        ],
      }).success,
    ).toBe(false);
    expect(
      moduleFlowCardSchema.safeParse({
        id: cardId,
        type: "LESSON",
        title: "Lesson",
        description: "",
      }).success,
    ).toBe(false);
    expect(
      moduleFlowCardSchema.safeParse({
        id: cardId,
        type: "QUIZ",
        title: "Quiz",
        description: "",
      }).success,
    ).toBe(false);
    expect(
      moduleFlowCardSchema.safeParse({
        id: cardId,
        type: "REFLECTION",
        title: "Reflection",
        description: "",
      }).success,
    ).toBe(false);
    expect(
      moduleFlowCardSchema.safeParse({
        id: cardId,
        type: "BRAIN_HACK",
        title: "Brain Hack",
        description: "   ",
      }).success,
    ).toBe(false);
    expect(
      moduleFlowCardSchema.safeParse({
        ...localizedCard,
        translations: [localizedCard.translations[0], localizedCard.translations[0]],
      }).success,
    ).toBe(false);
  });

  it("resolves localized content with Amharic fallback and normalizes legacy cards", () => {
    expect(resolveModuleCardContent(localizedCard, "en")).toMatchObject({
      title: "Reflection",
      description: "What helped you start today?",
      contentLocale: "en",
      translationFallback: false,
    });
    const legacy = {
      id: cardId,
      type: "REFLECTION" as const,
      title: "ራስ-ነጸብራቅ",
      description: "ምን ተለወጠ?",
      translations: [{ locale: "am" as const, title: "ራስ-ነጸብራቅ", description: "ምን ተለወጠ?" }],
    };
    expect(resolveModuleCardContent(legacy, "en")).toMatchObject({
      title: "ራስ-ነጸብራቅ",
      contentLocale: "am",
      translationFallback: true,
    });
    expect(
      resolveModuleCardContent(
        { title: "ራስ-ነጸብራቅ", description: "ምን ተለወጠ?" },
        "en",
      ),
    ).toMatchObject({
      title: "ራስ-ነጸብራቅ",
      contentLocale: "am",
      translationFallback: true,
    });
    const normalized = normalizeModuleCard({ ...legacy, translations: undefined }, 2);
    expect(normalized).toMatchObject({
      order: 2,
      type: "REFLECTION",
      title: "ራስ-ነጸብራቅ",
      translations: [
        { locale: "am", title: "ራስ-ነጸብራቅ", description: "ምን ተለወጠ?" },
      ],
    });
  });
});
