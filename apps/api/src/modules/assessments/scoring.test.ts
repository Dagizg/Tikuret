import { describe, expect, it } from "vitest";
import {
  bandFor,
  buildRecommendations,
  buildStrengths,
  computeDimensionResults,
  parseScoringConfiguration,
  type ScorableQuestion,
} from "./scoring.js";

const configuration = parseScoringConfiguration({
  dimensions: [
    { key: "inattention", sectionKey: "inattention", maxScore: 36, label: "Attention experiences" },
    { key: "hyperactivity", sectionKey: "hyperactivity", maxScore: 36, label: "Activity experiences" },
    { key: "emotional", sectionKey: "emotional", maxScore: 24, label: "Emotional regulation" },
  ],
  functionalImpactSectionKey: "functional_impact",
  contextSectionKey: "context",
  disclaimer: "Not a diagnosis.",
});

const questions: ScorableQuestion[] = [
  { id: "ia-1", questionKey: "ia_1", sectionKey: "inattention", order: 1 },
  { id: "ia-2", questionKey: "ia_2", sectionKey: "inattention", order: 2 },
  { id: "hi-1", questionKey: "hi_1", sectionKey: "hyperactivity", order: 1 },
  { id: "er-1", questionKey: "er_1", sectionKey: "emotional", order: 1 },
  { id: "ctx-1", questionKey: "ctx_1", sectionKey: "context", order: 1 },
];

describe("assessment scoring configuration", () => {
  it("keeps valid dimensions and ignores malformed entries", () => {
    const parsed = parseScoringConfiguration({
      dimensions: [
        { key: "inattention", sectionKey: "inattention", maxScore: 36, label: "Attention" },
        { key: "unknown", sectionKey: "x", maxScore: 1, label: "Bad" },
        { key: "emotional", sectionKey: "emotional", maxScore: "24", label: "Bad" },
      ],
    });
    expect(parsed.dimensions).toHaveLength(1);
    expect(parsed.dimensions[0]?.key).toBe("inattention");
  });

  it("falls back to an empty configuration for invalid values", () => {
    expect(parseScoringConfiguration(null).dimensions).toHaveLength(0);
    expect(parseScoringConfiguration("not-an-object").dimensions).toHaveLength(0);
  });
});

describe("assessment bands", () => {
  it.each([
    [0, 36, "fewer"],
    [11, 36, "fewer"],
    [12, 36, "some"],
    [23, 36, "some"],
    [24, 36, "more"],
    [36, 36, "more"],
    [0, 0, "fewer"],
  ] as const)("bands a score of %i out of %i as %s", (score, maxScore, band) => {
    expect(bandFor(score, maxScore)).toBe(band);
  });
});

describe("computeDimensionResults", () => {
  it("sums scores per section and never rises above the configured maximum", () => {
    const results = computeDimensionResults(
      configuration,
      questions,
      [
        { questionId: "ia-1", score: 4, answer: {} },
        { questionId: "ia-2", score: 4, answer: {} },
        { questionId: "hi-1", score: 2, answer: {} },
        { questionId: "er-1", score: 4, answer: {} },
        { questionId: "ctx-1", score: 4, answer: {} },
      ],
      "en",
    );
    expect(results.map((result) => [result.key, result.score, result.maxScore, result.band])).toEqual([
      ["inattention", 8, 36, "fewer"],
      ["hyperactivity", 2, 36, "fewer"],
      ["emotional", 4, 24, "fewer"],
    ]);
    expect(results[0]?.summary).toContain("fewer");
  });

  it("returns localized summaries without diagnostic language", () => {
    const results = computeDimensionResults(
      configuration,
      questions,
      [{ questionId: "ia-1", score: 4, answer: {} }],
      "am",
    );
    expect(results[0]?.summary).toMatch(/ትኩረት/);
    expect(results[0]?.summary).not.toMatch(/ADHD|diagnos|ምርመራ/i);
  });
});

describe("assessment recommendations", () => {
  const modules = [1, 2, 3, 4, 5, 6, 7, 8].map((number) => ({
    id: `module-${number}`,
    slug: `module-${number}`,
    title: `Module ${number}`,
  }));

  it("always suggests the foundational module last", () => {
    const recommendations = buildRecommendations({
      goals: [],
      dimensions: [],
      modules,
      locale: "en",
    });
    expect(recommendations.at(-1)?.targetId).toBe("module-1");
  });

  it("adds modules for higher bands and goal priorities", () => {
    const dimensions = computeDimensionResults(
      configuration,
      questions,
      [{ questionId: "ia-1", score: 4, answer: {} }],
      "en",
    ).map((dimension) => ({
      ...dimension,
      score: dimension.key === "inattention" ? 30 : dimension.score,
      band: dimension.key === "inattention" ? "more" as const : dimension.band,
    }));
    const recommendations = buildRecommendations({
      goals: [{ key: "time", priority: 1 }],
      dimensions,
      modules,
      locale: "en",
    });
    const ids = recommendations.map((recommendation) => recommendation.targetId);
    expect(ids).toContain("module-2");
    expect(ids).toContain("module-3");
    expect(ids).toContain("module-8");
    expect(ids[0]).not.toBe("module-1");
  });

  it("writes reasons in the requested language", () => {
    const recommendations = buildRecommendations({
      goals: [{ key: "focus", priority: 1 }],
      dimensions: [],
      modules,
      locale: "am",
    });
    expect(recommendations[0]?.reason).toMatch(/ስለሆነ|ስለሚ/);
  });
});

describe("strengths", () => {
  it("describes fewer difficulties without assigning a diagnosis", () => {
    const dimensions = computeDimensionResults(configuration, questions, [], "en");
    const strengths = buildStrengths(dimensions, "en");
    expect(strengths).toHaveLength(4);
    expect(strengths.join(" ")).not.toMatch(/diagnos|ADHD subtype/i);
  });
});
