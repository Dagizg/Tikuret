import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { ModuleThumbnail } from "../../components/ModuleThumbnail";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { apiRequest, isOffline } from "../../services/api";

type Translation = { locale: string; title: string; description?: string | null };
type LessonPreview = {
  id: string;
  slug: string;
  order: number;
  estimatedDuration: number | null;
  translation: Translation | null;
  translationFallback: boolean;
};
type ModulePreview = {
  id: string;
  slug: string;
  order: number;
  estimatedDuration: number | null;
  translation: Translation | null;
  translationFallback: boolean;
  lessons: LessonPreview[];
};
type Course = {
  id: string;
  slug: string;
  translation: Translation | null;
  translationFallback: boolean;
  modules: ModulePreview[];
};

export default function LearnScreen() {
  const { t, i18n } = useTranslation();
  const { onScroll, headerVisible } = useScrollHeader();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<Course[]>(`/api/v1/courses?locale=${i18n.language}`);
      setCourses(result);
      setOffline(isOffline());
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [i18n.language, t]);

  useEffect(() => { void load(); }, [load]);

  return (
    <SafeAreaView edges={headerVisible ? ["left", "right", "bottom"] : ["top", "left", "right", "bottom"]} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} onScroll={onScroll} scrollEventThrottle={16}>
        <Text style={styles.eyebrow}>TIKURET · ትኩረት</Text>
        <Text style={styles.title}>{t("learn")}</Text>
        <Text style={styles.subtitle}>Small, structured lessons. Move at your own pace.</Text>
        <SabaeanDivider />
        {offline && <Text style={styles.offline}>{t("offline")}</Text>}
        {loading && <ActivityIndicator color={colors.forest} style={styles.center} />}
        {error && (
          <View style={styles.stateCard}>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable onPress={() => void load()}><Text style={styles.link}>{t("tryAgain")}</Text></Pressable>
          </View>
        )}
        {!loading && !error && courses.length === 0 && (
          <View style={styles.stateCard}><Text style={styles.stateText}>Published courses will appear here.</Text></View>
        )}
        {courses.map((course) => (
          <View key={course.id} style={styles.courseSection}>
            {course.translationFallback && <Text style={styles.fallback}>{t("contentFallback")}</Text>}
            <Text style={styles.courseTitle}>{course.translation?.title ?? course.slug}</Text>
            {course.modules.map((module) => (
              <Pressable
                accessibilityRole="button"
                key={module.id}
                style={styles.module}
                onPress={() => router.push({ pathname: "/module/[id]", params: { id: module.id } })}
              >
                <ModuleThumbnail order={module.order} />
                <View style={styles.moduleCopy}>
                  <Text numberOfLines={2} style={styles.moduleTitle}>{module.translation?.title ?? module.slug}</Text>
                  {module.translation?.description && (
                    <Text numberOfLines={2} style={styles.moduleDescription}>
                      {module.translation.description}
                    </Text>
                  )}
                  {module.translationFallback && <Text numberOfLines={1} style={styles.fallback}>{t("contentFallback")}</Text>}
                  <View style={styles.moduleFooter}>
                    <Text style={styles.lessonCount} accessibilityLabel={`${module.lessons.length} ${t("lessons")}`}>
                      {module.lessons.length}
                    </Text>
                    <Text style={styles.arrow}>›</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 36 },
  eyebrow: { color: colors.terracotta, fontWeight: "800", fontSize: 12, letterSpacing: 0.6 },
  title: { color: colors.ink, fontSize: 30, fontWeight: "800", marginTop: 6, marginBottom: 18 },
  subtitle: { color: colors.inkMuted, lineHeight: 22, marginTop: -10, marginBottom: 12 },
  offline: { color: colors.terracotta, backgroundColor: "#F8E8E2", padding: 10, borderRadius: 12, marginBottom: 12 },
  center: { marginTop: 32 },
  stateCard: { padding: 18, backgroundColor: colors.parchmentCard, borderRadius: 22, borderWidth: 1, borderColor: colors.parchmentBorder, marginBottom: 16 },
  stateText: { color: colors.ink, lineHeight: 22 },
  link: { color: colors.forest, fontWeight: "800", marginTop: 12 },
  courseSection: { gap: 12 },
  courseTitle: { fontSize: 20, color: colors.forest, fontWeight: "800", marginBottom: 2 },
  module: { minHeight: 128, flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.parchmentCard, borderRadius: 22, padding: 12, borderWidth: 1, borderColor: colors.parchmentBorder },
  moduleCopy: { flex: 1, alignSelf: "stretch", justifyContent: "center" },
  moduleTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  moduleDescription: { color: colors.inkMuted, fontSize: 12, lineHeight: 17, marginTop: 5 },
  moduleFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  lessonCount: { minWidth: 26, height: 24, textAlign: "center", textAlignVertical: "center", overflow: "hidden", borderRadius: 12, paddingHorizontal: 7, color: colors.forest, backgroundColor: colors.forestMuted, fontSize: 12, fontWeight: "800" },
  arrow: { fontSize: 24, color: colors.forest, lineHeight: 26 },
  fallback: { color: colors.terracotta, fontSize: 12, marginTop: 6 },
});
