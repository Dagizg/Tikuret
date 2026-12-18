import { describe, expect, it } from "vitest";
import {
  modulesForTopic,
  type TopicCategory,
  type TopicModule,
} from "./topicGrouping";

const moduleOne: TopicModule = {
  id: "module-1",
  slug: "module-1",
  order: 1,
  estimatedDuration: 28,
  lessonCount: 4,
  translation: { locale: "en", title: "Understand ADHD", description: "Intro" },
  translationFallback: false,
  course: {
    id: "course-1",
    slug: "foundations",
    order: 1,
    translation: { locale: "en", title: "Foundations" },
    translationFallback: false,
  },
};

const moduleTwo: TopicModule = {
  ...moduleOne,
  id: "module-2",
  slug: "module-2",
  order: 2,
  translation: { locale: "en", title: "Focus", description: "Focus skills" },
};

const topics: TopicCategory[] = [
  {
    id: "topic-1",
    slug: "adhd-challenges",
    order: 1,
    translation: { locale: "en", title: "ADHD challenges" },
    translationFallback: false,
    modules: [moduleOne],
  },
  {
    id: "topic-2",
    slug: "mental-health",
    order: 2,
    translation: { locale: "en", title: "Mental health" },
    translationFallback: false,
    modules: [moduleOne],
  },
  {
    id: "topic-3",
    slug: "productivity",
    order: 3,
    translation: { locale: "en", title: "Productivity" },
    translationFallback: false,
    modules: [moduleTwo],
  },
];

describe("topic module grouping", () => {
  it("deduplicates modules shared by multiple topics when showing all", () => {
    const modules = modulesForTopic(topics, null);
    expect(modules.map((module) => module.id)).toEqual([
      "module-1",
      "module-2",
    ]);
    expect(modules[0].topicTitles).toEqual([
      "ADHD challenges",
      "Mental health",
    ]);
  });

  it("filters modules by selected topic while preserving all topic labels", () => {
    const modules = modulesForTopic(topics, "mental-health");
    expect(modules).toHaveLength(1);
    expect(modules[0].id).toBe("module-1");
    expect(modules[0].topicTitles).toEqual([
      "ADHD challenges",
      "Mental health",
    ]);
  });

  it("returns an empty list for an unknown topic", () => {
    expect(modulesForTopic(topics, "missing-topic")).toEqual([]);
  });
});
