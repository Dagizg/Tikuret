import { useEffect, useState } from "react";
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
import { lessonUrlSlug } from "@tikuret/contracts";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../../services/api";

type LibraryItem = {
  id: string;
  type: "LESSON" | "TAKEAWAY" | "BRAIN_HACK" | "REFLECTION";
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  content: string;
  stage: "takeaway" | "reading" | "reflection";
  createdAt: string;
};
type ReflectionAttempt = {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  assessment: { title: string; version: number };
  result: {
    inattentionScore: number;
    hyperactivityScore: number;
    emotionalRegulationScore: number;
    calculatedAt: string;
  } | null;
};

const bookmarkTypes = ["LESSON", "TAKEAWAY", "BRAIN_HACK", "REFLECTION"] as const;

export default function LibraryCategoryScreen() {
  const { type } = useLocalSearchParams<{ type: string }>();
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [attempts, setAttempts] = useState<ReflectionAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isSelfReflections = type === "SELF_REFLECTIONS";
  const categoryType = bookmarkTypes.find((entry) => entry === type);
  const title = isSelfReflections
    ? t("librarySelfReflections")
    : categoryType === "LESSON"
      ? t("libraryLessons")
      : categoryType === "TAKEAWAY"
        ? t("libraryTakeaways")
        : categoryType === "BRAIN_HACK"
          ? t("libraryBrainHacks")
          : t("libraryReflections");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const request = isSelfReflections
      ? apiRequest<ReflectionAttempt[]>(
          "/api/v1/users/me/assessment-attempts?limit=20",
        ).then((result) => {
          if (active) {
            setAttempts(
              result.filter(
                (attempt) => attempt.status === "COMPLETED" && attempt.result,
              ),
            );
          }
        })
      : apiRequest<{ items: LibraryItem[] }>(
          `/api/v1/library?locale=${i18n.language}`,
        ).then((result) => {
          if (active) {
            setItems(
              result.items.filter((item) => item.type === categoryType),
            );
          }
        });
    request
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(
          requestError instanceof ApiError && requestError.status === 401
            ? t("librarySignIn")
            : requestError instanceof Error
              ? requestError.message
              : t("errorGeneric"),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryType, i18n.language, isSelfReflections, t]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        {loading && <ActivityIndicator color={colors.forest} />}
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {!loading && !error && isSelfReflections && (
          <View style={styles.list}>
            {attempts.map((attempt) => (
              <Pressable
                key={attempt.id}
                accessibilityRole="button"
                style={styles.card}
                onPress={() =>
                  router.push({
                    pathname: "/reflection-result/[attemptId]",
                    params: { attemptId: attempt.id },
                  })
                }
              >
                <Text style={styles.lessonTitle}>
                  {attempt.assessment.title}
                </Text>
                <Text style={styles.contentText}>
                  {attempt.completedAt
                    ? new Date(attempt.completedAt).toLocaleDateString(
                        i18n.language,
                      )
                    : ""}
                </Text>
                {attempt.result && (
                  <Text style={styles.scores}>
                    {attempt.result.inattentionScore} /{" "}
                    {attempt.result.hyperactivityScore} /{" "}
                    {attempt.result.emotionalRegulationScore}
                  </Text>
                )}
                <Text style={styles.openCard}>{t("openCard")}</Text>
              </Pressable>
            ))}
            {attempts.length === 0 && (
              <Text style={styles.empty}>{t("libraryEmpty")}</Text>
            )}
          </View>
        )}
        {!loading && !error && !isSelfReflections && (
          <View style={styles.list}>
            {items.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={styles.card}
                onPress={() =>
                  router.push({
                    pathname: "/lesson/[slug]",
                    params: {
                      slug: lessonUrlSlug(item.lessonTitle, item.lessonSlug),
                      stage: item.stage,
                    },
                  })
                }
              >
                <Text style={styles.lessonTitle}>{item.lessonTitle}</Text>
                {item.content ? (
                  <Text style={styles.contentText} numberOfLines={2}>
                    {item.content}
                  </Text>
                ) : null}
                <Text style={styles.openCard}>{t("openCard")}</Text>
              </Pressable>
            ))}
            {items.length === 0 && (
              <Text style={styles.empty}>{t("libraryEmpty")}</Text>
            )}
          </View>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={title}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/library");
        }}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 36 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  error: { color: colors.terracotta, marginBottom: 12 },
  empty: { color: colors.inkMuted, lineHeight: 23, marginTop: 12 },
  list: { gap: 10, marginTop: 16 },
  card: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 16,
  },
  lessonTitle: { color: colors.terracotta, fontSize: 12, fontWeight: "800" },
  contentText: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 25,
    marginTop: 6,
  },
  scores: {
    color: colors.inkMuted,
    fontSize: 13,
    marginTop: 4,
  },
  openCard: {
    color: colors.forest,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
  },
});
