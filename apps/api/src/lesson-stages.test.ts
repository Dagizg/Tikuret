import { describe, expect, it } from "vitest";
import {
  getLessonStages,
  isLessonStageUnlocked,
  nextLessonStage,
} from "@tikuret/contracts";

describe("sequential lesson stages", () => {
  it("places an optional quiz between takeaway and reflection", () => {
    expect(getLessonStages(true)).toEqual([
      "reading",
      "takeaway",
      "quiz",
      "reflection",
    ]);
    expect(nextLessonStage(["reading", "takeaway"], true)).toBe("quiz");
    expect(isLessonStageUnlocked("reflection", ["reading", "takeaway"], true))
      .toBe(false);
  });

  it("unlocks reflection directly after takeaway when there is no quiz", () => {
    expect(getLessonStages(false)).toEqual([
      "reading",
      "takeaway",
      "reflection",
    ]);
    expect(nextLessonStage(["reading", "takeaway"], false)).toBe("reflection");
    expect(isLessonStageUnlocked("reflection", ["reading", "takeaway"], false))
      .toBe(true);
  });
});
