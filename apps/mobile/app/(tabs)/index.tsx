import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import type { LessonStage } from "@tikuret/contracts";
import {
  HomeStickyHeader,
  HOME_HEADER_SPACER_HEIGHT,
} from "../../components/HomeStickyHeader";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { ApiError, apiRequest } from "../../services/api";

type HomeData = {
  greetingName: string | null;
  completedLessons: number;
  continueLesson: {
    id: string;
    nextStage: LessonStage;
    translation: { title: string } | null;
    module: { translation: { title: string } | null };
  } | null;
  recommendations: Array<{
    reason: string;
    module: { id: string; translation: { title: string } | null };
  }>;
};
type Course = { modules: Array<{ lessons: Array<{ id: string }> }> };

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [data, setData] = useState<HomeData | null>(null);
  const [totalLessons, setTotalLessons] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.setValue(event.nativeEvent.contentOffset.y);
    },
    [scrollY],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [home, courses] = await Promise.all([
        apiRequest<HomeData>(`/api/v1/home?locale=${i18n.language}`),
        apiRequest<Course[]>(`/api/v1/courses?locale=${i18n.language}`),
      ]);
      setData(home);
      setTotalLessons(
        courses.reduce(
          (total, course) =>
            total +
            course.modules.reduce(
              (count, module) => count + module.lessons.length,
              0,
            ),
          0,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiError && requestError.status === 401
          ? "Sign in to see your learning plan."
          : requestError instanceof Error
            ? requestError.message
            : t("errorGeneric"),
      );
    } finally {
      setLoading(false);
    }
  }, [i18n.language, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      style={styles.safe}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <View style={styles.body}>
          <Text style={styles.greeting}>
            ሰላም{data?.greetingName ? `, ${data.greetingName}` : ""}
          </Text>
          <Text style={styles.title}>{t("oneThing")}</Text>
          {loading && (
            <ActivityIndicator color={colors.forest} style={styles.loading} />
          )}
          {error && (
            <View style={styles.card}>
              <Text style={styles.heroText}>{error}</Text>
              <Pressable onPress={() => router.push("/account")}>
                <Text style={styles.link}>Sign in or create account</Text>
              </Pressable>
              <Pressable onPress={() => void load()}>
                <Text style={styles.link}>{t("tryAgain")}</Text>
              </Pressable>
            </View>
          )}
          {data && (
            <>
              <View style={styles.card}>
                <Text style={styles.eyebrow}>
                  {t("today")}&apos;s intention
                </Text>
                <Text style={styles.cardTitle}>
                  {data.continueLesson
                    ? "Continue with one small lesson"
                    : "Choose one small next step"}
                </Text>
                <Text style={styles.heroText}>
                  {data.completedLessons} lessons completed. Progress at your
                  own pace.
                </Text>
                <View style={styles.progressSummary}>
                  <View style={styles.progressLabels}>
                    <Text style={styles.progressLabel}>
                      YOUR LEARNING JOURNEY
                    </Text>
                    <Text style={styles.progressLabel}>
                      {data.completedLessons}/{totalLessons}
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${totalLessons ? Math.min(100, (data.completedLessons / totalLessons) * 100) : 0}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
                {data.continueLesson && (
                  <Pressable
                    style={styles.button}
                    onPress={() =>
                      data.continueLesson!.nextStage === "quiz"
                        ? router.push({
                            pathname: "/quiz/[lessonId]",
                            params: { lessonId: data.continueLesson!.id },
                          })
                        : router.push({
                            pathname: "/lesson/[id]",
                            params: {
                              id: data.continueLesson!.id,
                              stage: data.continueLesson!.nextStage,
                            },
                          })
                    }
                  >
                    <Text style={styles.buttonText}>
                      {data.continueLesson.translation?.title ??
                        "Continue lesson"}{" "}
                      · {data.continueLesson.module.translation?.title ?? ""}
                    </Text>
                  </Pressable>
                )}
                {!data.continueLesson && (
                  <Pressable
                    style={styles.button}
                    onPress={() => router.push("/(tabs)/learn")}
                  >
                    <Text style={styles.buttonText}>{t("learn")}</Text>
                  </Pressable>
                )}
              </View>
              <SabaeanDivider />
              <View style={styles.reflectionCard}>
                <Text style={styles.reflectionEyebrow}>
                  OPTIONAL SELF-REFLECTION
                </Text>
                <Text style={styles.reflectionTitle}>
                  Notice your attention patterns
                </Text>
                <Text style={styles.heroText}>{t("assessmentNotice")}</Text>
                <Pressable
                  style={styles.secondaryButton}
                  onPress={() => router.push("/assessment")}
                >
                  <Text style={styles.secondaryButtonText}>
                    Open self-reflection
                  </Text>
                </Pressable>
              </View>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>For you</Text>
                <Pressable onPress={() => router.push("/habits")}>
                  <Text style={styles.link}>{t("habits")}</Text>
                </Pressable>
              </View>
              {data.recommendations.length > 0 ? (
                data.recommendations.map((item) => (
                  <Pressable
                    key={item.module.id}
                    style={styles.recommendation}
                    onPress={() =>
                      router.push({
                        pathname: "/module/[id]",
                        params: { id: item.module.id },
                      })
                    }
                  >
                    <Text style={styles.recommendationTitle}>
                      {item.module.translation?.title ?? "Recommended module"}
                    </Text>
                    <Text style={styles.recommendationText}>{item.reason}</Text>
                  </Pressable>
                ))
              ) : (
                <View style={styles.empty}>
                  <Text style={styles.emptyTitle}>No recommendations yet</Text>
                  <Text style={styles.emptyText}>
                    Choose learning goals during onboarding to get relevant
                    module suggestions.
                  </Text>
                  <Pressable onPress={() => router.push("/onboarding")}>
                    <Text style={styles.link}>Set learning goals</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
      <HomeStickyHeader
        scrollY={scrollY}
        title="ትኩረት"
        subtitle="TIKURET · LEARN AT YOUR PACE"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  scrollContent: { paddingBottom: 36 },
  headerSpacer: { height: HOME_HEADER_SPACER_HEIGHT },
  body: { paddingHorizontal: 20 },
  loading: { marginTop: 28 },
  greeting: { color: colors.terracotta, fontWeight: "700", marginTop: 16 },
  title: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 20,
  },
  card: { backgroundColor: colors.forest, borderRadius: 24, padding: 22 },
  reflectionCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 18,
    marginTop: 20,
  },
  reflectionEyebrow: {
    color: colors.terracotta,
    fontWeight: "800",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  reflectionTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 8,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.forest,
    borderRadius: 13,
    padding: 12,
    marginTop: 14,
    alignItems: "center",
  },
  secondaryButtonText: { color: colors.forest, fontWeight: "800" },
  eyebrow: {
    color: colors.antiqueGold,
    fontWeight: "800",
    fontSize: 12,
    textTransform: "uppercase",
  },
  cardTitle: { color: "white", fontSize: 22, fontWeight: "800", marginTop: 10 },
  heroText: {
    color: colors.parchmentCard,
    opacity: 0.84,
    lineHeight: 21,
    marginTop: 8,
  },
  progressSummary: { marginTop: 18 },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  progressLabel: {
    color: colors.parchmentCard,
    fontSize: 10,
    fontWeight: "700",
  },
  progressTrack: {
    height: 7,
    borderRadius: 5,
    backgroundColor: "#FFFFFF35",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: colors.antiqueGold,
  },
  button: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 13,
    padding: 13,
    marginTop: 16,
  },
  buttonText: { color: colors.forest, fontWeight: "800" },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: { color: colors.ink, fontSize: 20, fontWeight: "800" },
  link: { color: colors.antiqueGold, fontWeight: "800", marginTop: 10 },
  recommendation: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 18,
    marginBottom: 10,
  },
  recommendationTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  recommendationText: { color: colors.inkMuted, lineHeight: 21, marginTop: 8 },
  empty: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 20,
  },
  emptyTitle: { color: colors.ink, fontWeight: "800", fontSize: 16 },
  emptyText: { color: colors.inkMuted, lineHeight: 21, marginTop: 6 },
});
