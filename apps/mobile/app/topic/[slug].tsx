import { useCallback, useEffect, useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { moduleUrlSlug } from "@tikuret/contracts";
import { ModuleThumbnail } from "../../components/ModuleThumbnail";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { modulesForTopic, type TopicCategory } from "../../lib/topicGrouping";
import { apiRequest, isOffline } from "../../services/api";

export default function TopicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [topics, setTopics] = useState<TopicCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<TopicCategory[]>(
        `/api/v1/topics?locale=${i18n.language}`,
      );
      setTopics(result);
      setOffline(isOffline());
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [i18n.language, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const isAll = !slug || slug === "all";
  const activeTopic = isAll
    ? undefined
    : topics.find((topic) => topic.slug === slug);
  const modules = useMemo(
    () => modulesForTopic(topics, isAll ? null : (slug ?? null)),
    [isAll, slug, topics],
  );
  const title = isAll
    ? t("allTopics")
    : (activeTopic?.translation?.title ?? slug ?? t("topics"));

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      style={styles.safe}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        {offline && <Text style={styles.offline}>{t("offline")}</Text>}
        {activeTopic?.translationFallback && (
          <Text style={styles.fallback}>{t("contentFallback")}</Text>
        )}
        {loading && topics.length === 0 && (
          <ActivityIndicator color={colors.forest} style={styles.center} />
        )}
        {error && (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable onPress={() => void load()}>
              <Text style={styles.link}>{t("tryAgain")}</Text>
            </Pressable>
          </View>
        )}
        {!loading && !error && modules.length === 0 && (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>
              {isAll ? t("coursesEmpty") : t("topicModulesEmpty")}
            </Text>
          </View>
        )}
        {modules.length > 0 && (
          <View style={styles.moduleList}>
            <Text style={styles.sectionTitle}>
              {t("topicModuleCount", { count: modules.length })}
            </Text>
            {modules.map((module) => (
              <Pressable
                accessibilityRole="button"
                key={module.id}
                style={styles.module}
                onPress={() =>
                  router.push({
                    pathname: "/module/[slug]",
                    params: {
                      slug: moduleUrlSlug(
                        module.translation?.title,
                        module.slug,
                      ),
                    },
                  })
                }
              >
                <ModuleThumbnail order={module.order} />
                <View style={styles.moduleCopy}>
                  <Text numberOfLines={1} style={styles.courseLabel}>
                    {module.course.translation?.title ?? module.course.slug}
                  </Text>
                  <Text numberOfLines={2} style={styles.moduleTitle}>
                    {module.translation?.title ?? module.slug}
                  </Text>
                  {module.translation?.description ? (
                    <Text numberOfLines={2} style={styles.moduleDescription}>
                      {module.translation.description}
                    </Text>
                  ) : null}
                  {module.topicTitles.length > 0 && (
                    <Text numberOfLines={1} style={styles.topicTags}>
                      {module.topicTitles.join(" · ")}
                    </Text>
                  )}
                  {module.translationFallback && (
                    <Text numberOfLines={1} style={styles.fallback}>
                      {t("contentFallback")}
                    </Text>
                  )}
                  <Text
                    style={styles.lessonCount}
                    accessibilityLabel={t("moduleLessonCount", {
                      count: module.lessonCount,
                    })}
                  >
                    {t("moduleLessonCount", { count: module.lessonCount })}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={title}
        onBack={() => router.back()}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 36 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  offline: {
    color: colors.terracotta,
    backgroundColor: colors.terracottaMuted,
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  center: { marginTop: 32 },
  stateCard: {
    padding: 18,
    backgroundColor: colors.parchmentCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    marginBottom: 16,
  },
  stateText: { color: colors.ink, lineHeight: 22 },
  link: { color: colors.forest, fontWeight: "800", marginTop: 12 },
  sectionTitle: {
    fontSize: 14,
    color: colors.inkMuted,
    fontWeight: "700",
    marginBottom: 4,
  },
  moduleList: { gap: 12 },
  module: {
    minHeight: 128,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.parchmentCard,
    borderRadius: 22,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
  },
  moduleCopy: { flex: 1, alignSelf: "stretch", justifyContent: "center" },
  courseLabel: {
    color: colors.terracotta,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  moduleTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  moduleDescription: {
    color: colors.inkMuted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  topicTags: {
    color: colors.forest,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 5,
  },
  lessonCount: {
    color: colors.inkMuted,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 6,
  },
  fallback: { color: colors.terracotta, fontSize: 12, marginTop: 6 },
});
