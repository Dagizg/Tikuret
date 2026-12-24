import { useCallback, useEffect, useState } from "react";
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
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../../services/api";

type Dimension = {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  percentage: number;
  band: string;
  summary: string;
};
type Results = {
  attemptId: string;
  assessmentTitle: string;
  completedAt: string | null;
  dimensions: Dimension[];
  functionalImpact: Array<{
    domain: string;
    impactLevel: number;
    description: string | null;
  }>;
  strengths: string[];
  goals: Array<{ key: string; name: string }>;
  recommendations: Array<{
    reason: string;
    module: { id: string; slug: string; title: string };
  }>;
  guidance: {
    title: string;
    body: string;
    professional: string;
    urgent: string;
  };
  disclaimer: string;
};

export default function ReflectionResultScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [results, setResults] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!attemptId) return;
    setLoading(true);
    setError(null);
    try {
      setResults(
        await apiRequest<Results>(
          `/api/v1/assessment-attempts/${attemptId}/results?locale=${i18n.language}`,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiError && requestError.status === 401
          ? "Sign in to view this self-reflection."
          : requestError instanceof Error
            ? requestError.message
            : t("errorGeneric"),
      );
    } finally {
      setLoading(false);
    }
  }, [attemptId, i18n.language, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        {loading && (
          <ActivityIndicator color={colors.forest} style={styles.loader} />
        )}
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {results && (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroEyebrow}>YOUR REFLECTION</Text>
              <Text style={styles.heroTitle}>{results.assessmentTitle}</Text>
              {results.completedAt && (
                <Text style={styles.heroCopy}>
                  {new Date(results.completedAt).toLocaleDateString(
                    i18n.language,
                  )}
                </Text>
              )}
              <Text style={styles.heroCopy}>{results.disclaimer}</Text>
            </View>
            {results.dimensions.map((dimension) => (
              <View key={dimension.key} style={styles.resultCard}>
                <View style={styles.resultHead}>
                  <Text style={styles.resultTitle}>{dimension.label}</Text>
                  <Text style={styles.resultScore}>
                    {dimension.score}/{dimension.maxScore}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${Math.min(100, dimension.percentage)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.copy}>{dimension.summary}</Text>
              </View>
            ))}
            {results.functionalImpact.length > 0 && (
              <View style={styles.resultCard}>
                <Text style={styles.resultTitle}>Daily impact</Text>
                {results.functionalImpact.map((impact) => (
                  <View key={impact.domain} style={styles.impactRow}>
                    <Text style={styles.impactDomain}>
                      {impact.domain.replaceAll("_", " ")}
                    </Text>
                    <Text style={styles.impactLevel}>
                      {impact.impactLevel}/4
                    </Text>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>Strengths</Text>
              {results.strengths.map((strength) => (
                <Bullet key={strength} text={strength} />
              ))}
            </View>
            {results.goals.length > 0 && (
              <View style={styles.resultCard}>
                <Text style={styles.resultTitle}>Your priorities</Text>
                {results.goals.map((goal) => (
                  <Bullet key={goal.key} text={goal.name} />
                ))}
              </View>
            )}
            <Text style={styles.sectionTitle}>Suggested next steps</Text>
            {results.recommendations.length > 0 ? (
              results.recommendations.map((recommendation) => (
                <Pressable
                  key={recommendation.module.id}
                  style={styles.recommendation}
                  onPress={() =>
                    router.push({
                      pathname: "/module/[slug]",
                      params: {
                        slug: moduleUrlSlug(
                          recommendation.module.title,
                          recommendation.module.slug,
                        ),
                      },
                    })
                  }
                >
                  <Text style={styles.recommendationTitle}>
                    {recommendation.module.title}
                  </Text>
                  <Text style={styles.copy}>{recommendation.reason}</Text>
                </Pressable>
              ))
            ) : (
              <View style={styles.resultCard}>
                <Text style={styles.copy}>
                  Choose learning goals to receive module suggestions.
                </Text>
              </View>
            )}
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>{results.guidance.title}</Text>
              <Text style={styles.copy}>{results.guidance.body}</Text>
              <Text style={styles.copy}>{results.guidance.professional}</Text>
              <Text style={styles.urgent}>{results.guidance.urgent}</Text>
            </View>
          </>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={results?.assessmentTitle ?? t("selfReflection")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/library");
        }}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 44 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  loader: { marginTop: 40 },
  error: {
    color: colors.terracotta,
    marginTop: 12,
    marginBottom: 12,
    lineHeight: 20,
  },
  copy: { color: colors.inkMuted, lineHeight: 22, marginTop: 6 },
  notice: {
    backgroundColor: colors.forestMuted,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    padding: 17,
    marginBottom: 14,
  },
  noticeTitle: {
    color: colors.forest,
    fontWeight: "800",
    fontSize: 16,
    marginBottom: 5,
  },
  bulletRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  bulletDot: { color: colors.terracotta, fontWeight: "900" },
  bulletText: { flex: 1, color: colors.inkMuted, lineHeight: 21 },
  hero: {
    backgroundColor: colors.forest,
    borderRadius: 24,
    padding: 22,
    marginBottom: 14,
  },
  heroEyebrow: {
    color: colors.antiqueGold,
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: {
    color: "white",
    fontSize: 22,
    lineHeight: 29,
    fontWeight: "800",
    marginTop: 8,
  },
  heroCopy: {
    color: colors.parchmentCard,
    opacity: 0.85,
    lineHeight: 22,
    marginTop: 10,
  },
  resultCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 16,
    marginBottom: 11,
  },
  resultHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    alignItems: "center",
  },
  resultTitle: {
    color: colors.ink,
    fontWeight: "800",
    fontSize: 16,
    flex: 1,
  },
  resultScore: { color: colors.forest, fontWeight: "800" },
  track: {
    height: 8,
    borderRadius: 5,
    backgroundColor: colors.parchmentSubtle,
    overflow: "hidden",
    marginTop: 8,
  },
  fill: { height: 8, borderRadius: 5, backgroundColor: colors.forest },
  impactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.parchmentBorder,
  },
  impactDomain: { color: colors.ink, textTransform: "capitalize" },
  impactLevel: { color: colors.forest, fontWeight: "800" },
  sectionTitle: {
    color: colors.forest,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 16,
    marginBottom: 9,
  },
  recommendation: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 16,
    marginBottom: 9,
  },
  recommendationTitle: { color: colors.ink, fontWeight: "800" },
  urgent: { color: colors.terracotta, fontWeight: "700", lineHeight: 21, marginTop: 10 },
});
