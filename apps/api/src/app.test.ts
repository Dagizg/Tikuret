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
    it.each(["http://localhost:3000", "http://127.0.0.1:3000"])(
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
