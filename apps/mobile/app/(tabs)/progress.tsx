import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useScrollHeader } from "../../hooks/useScrollHeader";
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
  const { t } = useTranslation();
  const { onScroll, headerVisible } = useScrollHeader();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Progress>("/api/v1/progress")
      .then(setProgress)
      .catch((requestError) => setError(requestError instanceof Error ? requestError.message : t("errorGeneric")))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <SafeAreaView edges={headerVisible ? ["left", "right", "bottom"] : ["top", "left", "right", "bottom"]} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} onScroll={onScroll} scrollEventThrottle={16}>
        <Text style={styles.eyebrow}>TIKURET · ትኩረት</Text>
        <Text style={styles.title}>{t("progress")}</Text>
        <SabaeanDivider />
        {loading && <ActivityIndicator color={colors.forest} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {progress && (
          <>
            <View style={styles.grid}>
              {[
                [progress.lessonsCompleted, "Lessons"],
                [progress.modulesCompleted, "Modules"],
                [progress.focusSessions, "Focus sessions"],
                [progress.quizAttempts, "Knowledge checks"],
              ].map(([value, label]) => (
                <View key={String(label)} style={styles.stat}><Text style={styles.number}>{value}</Text><Text style={styles.label}>{label}</Text></View>
              ))}
            </View>
            {progress.averageQuizScore !== null && <Text style={styles.note}>Average self-check: {progress.averageQuizScore}% · a personal learning indicator, not a clinical score.</Text>}
            <Text style={styles.sectionTitle}>Module progress</Text>
            {progress.modules.map((module, index) => (
              <View key={`${index}-${module.translation?.title}`} style={styles.module}>
                <View style={styles.moduleHead}><Text style={styles.moduleTitle}>{module.translation?.title ?? `Module ${index + 1}`}</Text><Text style={styles.percent}>{module.completionPercentage}%</Text></View>
                <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, Math.max(0, module.completionPercentage))}%` }]} /></View>
              </View>
            ))}
            {progress.modules.length === 0 && <Text style={styles.label}>Your module progress will appear as you learn.</Text>}
            <Text style={styles.sectionTitle}>This week</Text>
            {progress.weeklyActivity.length === 0
              ? <Text style={styles.label}>Your learning activity will appear here.</Text>
              : progress.weeklyActivity.map((item, index) => <Text key={`${item.occurredAt}-${index}`} style={styles.activity}>• {new Date(item.occurredAt).toLocaleDateString()} · {item.activityType.replaceAll("_", " ").toLowerCase()}</Text>)}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 36 },
  eyebrow: { color: colors.terracotta, fontSize: 12, fontWeight: "800" },
  title: { fontSize: 28, fontWeight: "800", color: colors.forest, marginTop: 6, marginBottom: 12 },
  error: { color: colors.terracotta },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  stat: { width: "48%", backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18 },
  number: { fontSize: 30, fontWeight: "800", color: colors.forest },
  label: { color: colors.inkMuted, marginTop: 4 },
  note: { color: colors.inkMuted, lineHeight: 21, marginTop: 14 },
  sectionTitle: { color: colors.forest, fontSize: 19, fontWeight: "800", marginTop: 26, marginBottom: 10 },
  module: { backgroundColor: colors.parchmentCard, borderRadius: 18, padding: 15, marginBottom: 9, borderWidth: 1, borderColor: colors.parchmentBorder },
  moduleHead: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  moduleTitle: { flex: 1, color: colors.ink, fontWeight: "700" },
  percent: { color: colors.forest, fontWeight: "800" },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.parchmentSubtle, marginTop: 11 },
  fill: { height: 7, borderRadius: 4, backgroundColor: colors.forest },
  activity: { color: colors.inkMuted, paddingVertical: 6 },
});
