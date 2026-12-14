import { describe, expect, it } from "vitest";
import { registerSchema } from "@tikuret/contracts";
import { app } from "./app";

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
    it("keeps authenticated user endpoints available before loading goals", async () => {
      const response = await app.request("/api/v1/users/me");
      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toMatchObject({ error: "UNAUTHORIZED" });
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
