import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useResponsive } from "../../hooks/useResponsive";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { apiRequest } from "../../services/api";

type Progress = {
  lessonsCompleted: number;
  modulesCompleted: number;
  focusSessions: number;
  quizAttempts: number;
  averageQuizScore: number | null;
  modules: Array<{ translation: { title: string } | null; status: string; completionPercentage: number }>;
  weeklyActivity: Array<{ activityType: string; occurredAt: string }>;
};

export default function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const { isDesktop } = useResponsive();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<Progress>(`/api/v1/progress?locale=${i18n.language}`)
      .then((result) => {
        if (active) setProgress(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [i18n.language, t]);

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      style={styles.safe}
    >
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]} onScroll={onScroll} scrollEventThrottle={16}>
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        {loading && <ActivityIndicator color={colors.forest} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {progress && (
          <>
            <View style={styles.grid}>
              {[
                [progress.lessonsCompleted, t("progressLessons")],
                [progress.modulesCompleted, t("progressModules")],
                [progress.focusSessions, t("progressFocusSessions")],
                [progress.quizAttempts, t("progressQuizzes")],
              ].map(([value, label]) => (
                <View key={String(label)} style={[styles.stat, isDesktop && styles.statDesktop]}><Text style={styles.number}>{value}</Text><Text style={styles.label}>{label}</Text></View>
              ))}
            </View>
            {progress.averageQuizScore !== null && <Text style={styles.note}>{t("progressAverage", { score: progress.averageQuizScore })}</Text>}
            <Text style={styles.sectionTitle}>{t("progressModuleProgress")}</Text>
            <View style={isDesktop ? styles.moduleGridDesktop : undefined}>
              {progress.modules.map((module, index) => (
                <View key={`${index}-${module.translation?.title}`} style={[styles.module, isDesktop && styles.moduleDesktop]}>
                  <View style={styles.moduleHead}><Text style={styles.moduleTitle}>{module.translation?.title ?? `Module ${index + 1}`}</Text><Text style={styles.percent}>{module.completionPercentage}%</Text></View>
                  <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, Math.max(0, module.completionPercentage))}%` }]} /></View>
                </View>
              ))}
            </View>
            {progress.modules.length === 0 && <Text style={styles.label}>{t("progressEmpty")}</Text>}
          </>
        )}
      </ScrollView>
      <PageStickyHeader scrollY={scrollY} title={t("progress")} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 36 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  error: { color: colors.terracotta },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  stat: { width: "48%", backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18 },
  statDesktop: { width: "23.5%" },
  number: { fontSize: 30, fontWeight: "800", color: colors.forest },
  label: { color: colors.inkMuted, marginTop: 4 },
  note: { color: colors.inkMuted, lineHeight: 21, marginTop: 14 },
  sectionTitle: { color: colors.forest, fontSize: 19, fontWeight: "800", marginTop: 26, marginBottom: 10 },
  module: { backgroundColor: colors.parchmentCard, borderRadius: 18, padding: 15, marginBottom: 9, borderWidth: 1, borderColor: colors.parchmentBorder },
  moduleGridDesktop: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  moduleDesktop: { width: "48.5%" },
  moduleHead: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  moduleTitle: { flex: 1, color: colors.ink, fontWeight: "700" },
  percent: { color: colors.forest, fontWeight: "800" },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.parchmentSubtle, marginTop: 11 },
  fill: { height: 7, borderRadius: 4, backgroundColor: colors.forest },
  activity: { color: colors.inkMuted, paddingVertical: 6 },
});
