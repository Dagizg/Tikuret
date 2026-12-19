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
import { ApiError, apiRequest } from "../services/api";

type LibraryItem = {
  id: string;
  type: "TAKEAWAY" | "BRAIN_HACK" | "REFLECTION";
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  content: string;
  stage: "takeaway" | "reading" | "reflection";
  createdAt: string;
};

export default function LibraryScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const [items, setItems] = useState<LibraryItem[]>([]);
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
    return () => {
      active = false;
    };
  }, [i18n.language, t]);

  const sections: Array<{
    type: LibraryItem["type"];
    title: string;
  }> = [
    { type: "TAKEAWAY", title: t("libraryTakeaways") },
    { type: "BRAIN_HACK", title: t("libraryBrainHacks") },
    { type: "REFLECTION", title: t("libraryReflections") },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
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
        {!loading && !error && items.length === 0 && (
          <Text style={styles.empty}>{t("libraryEmpty")}</Text>
        )}
        {sections.map((section) => {
          const sectionItems = items.filter(
            (item) => item.type === section.type,
          );
          if (sectionItems.length === 0) return null;
          return (
            <View key={section.type} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {sectionItems.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  style={styles.card}
                  onPress={() =>
                    router.push({
                      pathname: "/lesson/[id]",
                      params: { id: item.lessonId, stage: item.stage },
                    })
                  }
                >
                  <Text style={styles.lessonTitle}>{item.lessonTitle}</Text>
                  <Text style={styles.contentText}>{item.content}</Text>
                </Pressable>
              ))}
            </View>
          );
        })}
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
  content: { paddingHorizontal: 20, paddingBottom: 36 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  error: { color: colors.terracotta, marginBottom: 12 },
  empty: { color: colors.inkMuted, lineHeight: 23, marginTop: 12 },
  section: { marginTop: 18 },
  sectionTitle: {
    color: colors.forest,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  card: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 16,
    marginBottom: 10,
  },
  lessonTitle: { color: colors.terracotta, fontSize: 12, fontWeight: "800" },
  contentText: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 25,
    marginTop: 6,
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
