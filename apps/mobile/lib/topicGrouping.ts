export type TopicTranslation = {
  locale: string;
  title: string;
};

export type TopicCourse = {
  id: string;
  slug: string;
  order: number;
  translation: TopicTranslation | null;
  translationFallback: boolean;
};

export type TopicModule = {
  id: string;
  slug: string;
  order: number;
  estimatedDuration: number | null;
  lessonCount: number;
  translation: (TopicTranslation & { description?: string | null }) | null;
  translationFallback: boolean;
  course: TopicCourse;
};

export type TopicCategory = {
  id: string;
  slug: string;
  order: number;
  translation: TopicTranslation | null;
  translationFallback: boolean;
  modules: TopicModule[];
};

export type CategorizedModule = TopicModule & {
  topicTitles: string[];
};

export function modulesForTopic(
  topics: TopicCategory[],
  topicSlug: string | null,
): CategorizedModule[] {
  const topicTitlesByModule = new Map<string, string[]>();
  const modulesById = new Map<string, TopicModule>();

  for (const topic of topics) {
    const topicTitle = topic.translation?.title ?? topic.slug;
    for (const module of topic.modules) {
      if (!modulesById.has(module.id)) modulesById.set(module.id, module);
      const titles = topicTitlesByModule.get(module.id) ?? [];
      if (!titles.includes(topicTitle)) titles.push(topicTitle);
      topicTitlesByModule.set(module.id, titles);
    }
  }

  const withTopics = (modules: TopicModule[]) =>
    modules.map((module) => ({
      ...module,
      topicTitles: topicTitlesByModule.get(module.id) ?? [],
    }));

  if (topicSlug) {
    const topic = topics.find((item) => item.slug === topicSlug);
    if (!topic) return [];
    const seen = new Set<string>();
    return withTopics(
      topic.modules.filter((module) => {
        if (seen.has(module.id)) return false;
        seen.add(module.id);
        return true;
      }),
    );
  }

  return withTopics(
    [...modulesById.values()].sort(
      (a, b) => a.course.order - b.course.order || a.order - b.order,
    ),
  );
}
