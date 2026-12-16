import { describe, expect, it } from "vitest";
import { lessonGroupTitle } from "./lessonGroupTitles";

describe("lesson group titles", () => {
  it("uses short localized titles for the time-management lessons", () => {
    expect(lessonGroupTitle(3, 1, "en", "fallback")).toBe("Reclaim Your Time");
    expect(lessonGroupTitle(3, 2, "en", "fallback")).toBe("Combat Time Blindness");
    expect(lessonGroupTitle(3, 1, "am", "fallback")).not.toBe("fallback");
  });

  it("falls back to the curriculum title when a group has no editorial title", () => {
    expect(lessonGroupTitle(9, 1, "en", "Curriculum title")).toBe("Curriculum title");
  });
});
