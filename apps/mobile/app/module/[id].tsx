import { useEffect, useState } from "react";
import { Stack, useLocalSearchParams, router } from "expo-router";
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
import { apiRequest } from "../../services/api";

type Translation = {
  locale: string;
  title: string;
  description?: string | null;
  objectives?: string[];
};
type Lesson = {
  id: string;
  slug: string;
  order: number;
  estimatedDuration: number | null;
  translation: { locale: string; title: string } | null;
  translationFallback: boolean;
  progress: { status: string; lastPosition: number | null } | null;
};
type Module = {
  id: string;
  slug: string;
  order: number;
  estimatedDuration: number | null;
  translation: Translation | null;
  translationFallback: boolean;
  lessons: Lesson[];
};

export default function ModuleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [module, setModule] = useState<Module | null>(null);
  const [error, setError] = useState<string | null>(null);
  const firstIncompleteLesson = module?.lessons.find(
    (lesson) => lesson.progress?.status !== "COMPLETED",
  );
  const actionLesson = firstIncompleteLesson ?? module?.lessons[0];
  const allLessonsCompleted =
    Boolean(module?.lessons.length) && !firstIncompleteLesson;
  const actionLabel = allLessonsCompleted
    ? t("reviewLessons")
    : firstIncompleteLesson?.progress?.status === "IN_PROGRESS"
      ? t("continueLesson")
      : t("startLesson");

  useEffect(() => {
    if (!id) return;
    apiRequest<Module>(`/api/v1/modules/${id}`)
      .then(setModule)
      .catch(() => setError(t("errorGeneric")));
  }, [id, t]);

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.safe}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: module?.translation?.title ?? t("lessons"),
          headerBackTitle: t("learn"),
          headerTintColor: colors.forest,
          headerStyle: { backgroundColor: colors.supportingNeutral },
          headerTitleStyle: {
            color: colors.forest,
            fontSize: 16,
            fontWeight: "800",
          },
          headerShadowVisible: false,
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {!module && !error && (
          <ActivityIndicator color={colors.forest} style={styles.loading} />
        )}
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {module && (
          <>
            {module.translationFallback && (
              <Text style={styles.fallback}>{t("contentFallback")}</Text>
            )}
            <Text style={styles.eyebrow}>MODULE {module.order}</Text>
            <Text style={styles.title}>
              {module.translation?.title ?? module.slug}
            </Text>
            {module.translation?.description && (
              <Text style={styles.description}>
                {module.translation.description}
              </Text>
            )}
            {module.translation?.objectives?.length ? (
              <View style={styles.objectives}>
                <Text style={styles.sectionTitle}>የትምህርቱ ዋና ዓላማዎች</Text>
                {module.translation.objectives.map((objective, index) => (
                  <Text key={`${index}-${objective}`} style={styles.objective}>
                    • {objective}
                  </Text>
                ))}
              </View>
            ) : null}
            <Text style={styles.sectionTitle}>{t("lessons")}</Text>
            {module.lessons.map((lesson) => (
              <Pressable
                accessibilityRole="button"
                key={lesson.id}
                style={styles.lesson}
                onPress={() =>
                  router.push({
                    pathname: "/lesson/[id]",
                    params: { id: lesson.id },
                  })
                }
              >
                <View style={styles.lessonOrder}>
                  <Text style={styles.lessonOrderText}>
                    {lesson.progress?.status === "COMPLETED"
                      ? "✓"
                      : lesson.order}
                  </Text>
                </View>
                <View style={styles.lessonCopy}>
                  <Text style={styles.lessonTitle}>
                    {lesson.translation?.title ?? lesson.slug}
                  </Text>
                  {lesson.estimatedDuration && (
                    <Text style={styles.duration}>
                      {lesson.estimatedDuration} {t("minutes")}
                    </Text>
                  )}
                </View>
                <Text style={styles.arrow}>›</Text>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
      {actionLesson && (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            style={styles.primaryButton}
            onPress={() =>
              router.push({
                pathname: "/lesson/[id]",
                params: { id: actionLesson.id },
              })
            }
          >
            <Text style={styles.primaryText}>{actionLabel}</Text>
            <Text numberOfLines={1} style={styles.primarySubtitle}>
              {actionLesson.translation?.title ?? actionLesson.slug}
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 28 },
  loading: { marginTop: 40 },
  error: { color: colors.terracotta },
  fallback: { color: colors.terracotta, marginBottom: 12 },
  eyebrow: {
    color: colors.terracotta,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  title: {
    color: colors.forest,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "800",
    marginTop: 8,
  },
  description: { color: colors.inkMuted, lineHeight: 23, marginTop: 10 },
  objectives: {
    backgroundColor: colors.forestMuted,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    padding: 16,
    marginTop: 20,
    gap: 8,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 24,
    marginBottom: 10,
  },
  objective: { color: colors.inkMuted, lineHeight: 22 },
  lesson: {
    backgroundColor: colors.parchmentCard,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  lessonOrder: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.parchmentSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  lessonOrderText: { color: colors.forest, fontWeight: "800" },
  lessonCopy: { flex: 1 },
  lessonTitle: { color: colors.ink, fontWeight: "700" },
  duration: { color: colors.inkMuted, marginTop: 5, fontSize: 12 },
  arrow: { fontSize: 24, color: colors.forest },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.supportingNeutral,
    borderTopWidth: 1,
    borderTopColor: colors.parchmentBorder,
  },
  primaryButton: {
    minHeight: 58,
    borderRadius: 16,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  primaryText: { color: colors.parchmentCard, fontWeight: "800", fontSize: 16 },
  primarySubtitle: {
    color: colors.parchmentCard,
    fontSize: 12,
    opacity: 0.85,
    marginTop: 2,
  },
});
