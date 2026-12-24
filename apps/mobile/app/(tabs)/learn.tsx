import { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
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
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useResponsive } from "../../hooks/useResponsive";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { modulesForTopic, type TopicCategory } from "../../lib/topicGrouping";
import { apiRequest, isOffline } from "../../services/api";

export default function LearnScreen() {
  const { t, i18n } = useTranslation();
  const { isDesktop } = useResponsive();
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

  const allModules = useMemo(() => modulesForTopic(topics, null), [topics]);

  const openTopic = (slug: string | null) => {
    router.push({
      pathname: "/topic/[slug]",
      params: { slug: slug ?? "all" },
    });
  };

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
        {!loading && !error && topics.length === 0 && (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>{t("coursesEmpty")}</Text>
          </View>
        )}
        {topics.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t("topics")}</Text>
            <View style={styles.topicGrid}>
              <Pressable
                accessibilityRole="button"
                onPress={() => openTopic(null)}
                style={[styles.topicCard, isDesktop && styles.topicCardDesktop]}
              >
                <Text style={styles.topicName}>{t("allTopics")}</Text>
                <Text style={styles.topicCount}>
                  {t("topicModuleCount", { count: allModules.length })}
                </Text>
              </Pressable>
              {topics.map((topic) => (
                <Pressable
                  accessibilityRole="button"
                  key={topic.id}
                  onPress={() => openTopic(topic.slug)}
                  style={[styles.topicCard, isDesktop && styles.topicCardDesktop]}
                >
                  <Text style={styles.topicName}>
                    {topic.translation?.title ?? topic.slug}
                  </Text>
                  <Text style={styles.topicCount}>
                    {t("topicModuleCount", { count: topic.modules.length })}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>
      <PageStickyHeader scrollY={scrollY} title={t("learn")} />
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
    fontSize: 18,
    color: colors.forest,
    fontWeight: "800",
    marginBottom: 12,
  },
  topicGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  topicCard: {
    width: "48.5%",
    minHeight: 88,
    padding: 14,
    justifyContent: "space-between",
    backgroundColor: colors.parchmentCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
  },
  topicCardDesktop: { width: "31.5%", minHeight: 104 },
  topicName: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
  },
  topicCount: {
    color: colors.inkMuted,
    fontSize: 11,
    marginTop: 8,
  },
});
