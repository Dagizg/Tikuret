import { useEffect, useState } from "react";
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
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../services/api";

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

export default function LibraryScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [attempts, setAttempts] = useState<ReflectionAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<{ items: LibraryItem[] }>(
      `/api/v1/library?locale=${i18n.language}`,
    )
      .then((result) => {
        if (active) setItems(result.items);
      })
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
    apiRequest<ReflectionAttempt[]>(
      "/api/v1/users/me/assessment-attempts?limit=20",
    )
      .then((result) => {
        if (active) {
          setAttempts(
            result.filter(
              (attempt) => attempt.status === "COMPLETED" && attempt.result,
            ),
          );
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [i18n.language, t]);

  const sections: Array<{
    type: LibraryItem["type"];
    title: string;
    description: string;
  }> = [
    { type: "LESSON", title: t("libraryLessons"), description: t("libraryLessonsDesc") },
    {
      type: "TAKEAWAY",
      title: t("libraryTakeaways"),
      description: t("libraryTakeawaysDesc"),
    },
    {
      type: "BRAIN_HACK",
      title: t("libraryBrainHacks"),
      description: t("libraryBrainHacksDesc"),
    },
    {
      type: "REFLECTION",
      title: t("libraryReflections"),
      description: t("libraryReflectionsDesc"),
    },
  ];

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
        {error === t("librarySignIn") && (
          <Pressable
            style={styles.primary}
            onPress={() => router.push("/account")}
          >
            <Text style={styles.primaryText}>{t("signIn")}</Text>
          </Pressable>
        )}
        {!loading && !error && (
          <View style={styles.cards}>
            {attempts.length > 0 && (
              <Pressable
                accessibilityRole="button"
                style={styles.categoryCard}
                onPress={() =>
                  router.push({
                    pathname: "/library-category/[type]",
                    params: { type: "SELF_REFLECTIONS" },
                  })
                }
              >
                <View style={styles.categoryHead}>
                  <Text style={styles.categoryTitle}>
                    {t("librarySelfReflections")}
                  </Text>
                  <Text style={styles.categoryCount}>{attempts.length}</Text>
                </View>
                <Text style={styles.categoryDescription}>
                  {t("librarySelfReflectionsDesc")}
                </Text>
                <Text style={styles.openCard}>{t("openCard")}</Text>
              </Pressable>
            )}
            {sections.map((section) => {
              const count = items.filter(
                (item) => item.type === section.type,
              ).length;
              if (count === 0) return null;
              return (
                <Pressable
                  key={section.type}
                  accessibilityRole="button"
                  style={styles.categoryCard}
                  onPress={() =>
                    router.push({
                      pathname: "/library-category/[type]",
                      params: { type: section.type },
                    })
                  }
                >
                  <View style={styles.categoryHead}>
                    <Text style={styles.categoryTitle}>{section.title}</Text>
                    <Text style={styles.categoryCount}>{count}</Text>
                  </View>
                  <Text style={styles.categoryDescription}>
                    {section.description}
                  </Text>
                  <Text style={styles.openCard}>{t("openCard")}</Text>
                </Pressable>
              );
            })}
            {attempts.length === 0 &&
              items.length === 0 && (
                <Text style={styles.empty}>{t("libraryEmpty")}</Text>
              )}
          </View>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={t("library")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(tabs)/profile");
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
  cards: { gap: 14, marginTop: 16 },
  categoryCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 18,
  },
  categoryHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  categoryTitle: {
    flex: 1,
    color: colors.forest,
    fontSize: 18,
    fontWeight: "800",
  },
  categoryDescription: {
    color: colors.inkMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  categoryCount: {
    color: colors.parchmentCard,
    backgroundColor: colors.forest,
    borderRadius: 11,
    minWidth: 24,
    paddingHorizontal: 8,
    paddingVertical: 2,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "800",
    overflow: "hidden",
  },
  openCard: {
    color: colors.forest,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 10,
  },
  primary: {
    backgroundColor: colors.forest,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  primaryText: { color: colors.parchmentCard, fontWeight: "800" },
});
