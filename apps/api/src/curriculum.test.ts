import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCurriculum } from "./curriculum.js";

const curriculum = parseCurriculum(
  readFileSync(resolve(process.cwd(), "../../lesons.md"), "utf8"),
);

describe("source curriculum import", () => {
  it("parses the eight source modules and all 32 lessons", () => {
    expect(curriculum).toHaveLength(8);
    expect(curriculum.map((module) => module.lessons.length)).toEqual(Array(8).fill(4));
    expect(curriculum[4]?.title).toBe("ልማዶችንና ዕለታዊ ሕይወትን መገንባት");
  });

  it("preserves lesson sections and answer keys as structured content", () => {
    const lesson = curriculum[0]?.lessons[0];
    expect(lesson?.title).toBe("ADHD ምንድን ነው?");
    expect(lesson?.blocks.some((block) => block.type === "objectives")).toBe(true);
    expect(lesson?.blocks.some((block) => block.type === "exercise")).toBe(true);
    const check = lesson?.blocks.find((block) => block.type === "knowledge_check");
    expect(check?.type === "knowledge_check" ? check.questions.length : 0).toBeGreaterThan(0);
  });
});
