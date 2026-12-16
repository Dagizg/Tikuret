import { describe, expect, it } from "vitest";
import { registerSchema } from "@tikuret/contracts";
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
      ["GET", "/api/v1/admin/lessons"],
      ["GET", "/api/v1/admin/quizzes"],
      ["GET", "/api/v1/admin/assessments"],
      ["GET", "/api/v1/admin/editors"],
      ["GET", "/api/v1/admin/media"],
      ["GET", "/api/v1/admin/content/revisions"],
      ["PATCH", "/api/v1/admin/courses/not-a-course/settings"],
      ["POST", "/api/v1/admin/quizzes"],
      ["POST", "/api/v1/admin/assessments"],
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
