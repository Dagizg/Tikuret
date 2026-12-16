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
import { SabaeanDivider } from "../../components/SabaeanDivider";
import {
  ApiError,
  apiRequest,
  isOffline,
  queueLessonCompletion,
} from "../../services/api";

type KnowledgeQuestion = { prompt: string; answer: string };
type Block =
  | { type: "objectives"; items: string[] }
  | {
      type: "text" | "example" | "exercise" | "reflection" | "takeaway";
      text: string;
    }
  | { type: "knowledge_check"; questions: KnowledgeQuestion[] };
type Translation = {
  locale: string;
  title: string;
  introduction: string | null;
  contentBlocks: Block[];
  keyTakeaway: string | null;
};
type Lesson = {
  id: string;
  slug: string;
  estimatedDuration: number | null;
  contentVersion: number;
  translation: Translation | null;
  contentLocale: string | null;
  translationFallback: boolean;
  module: { id: string; translation: { title: string } | null };
  progress: { status: string; lastPosition: number | null } | null;
  bookmarked: boolean;
};
type ModuleLesson = {
  id: string;
  order: number;
  slug: string;
  translation: { title: string } | null;
};
type ModuleLessons = { lessons: ModuleLesson[] };

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [knowledgeVisible, setKnowledgeVisible] = useState<
    Record<string, boolean>
  >({});
  const [moduleLessons, setModuleLessons] = useState<ModuleLesson[] | null>(
    null,
  );
  const [sequenceError, setSequenceError] = useState<string | null>(null);
  const [sequenceRetry, setSequenceRetry] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    setLesson(null);
    apiRequest<Lesson>(`/api/v1/lessons/${id}?locale=${i18n.language}`)
      .then((result) => {
        if (active) {
          setLesson(result);
          setOffline(isOffline());
        }
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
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
  }, [id, i18n.language, t]);

  useEffect(() => {
    if (!lesson?.module.id) {
      setModuleLessons(null);
      return;
    }

    let active = true;
    setModuleLessons(null);
    setSequenceError(null);
    apiRequest<ModuleLessons>(
      `/api/v1/modules/${lesson.module.id}?locale=${i18n.language}`,
    )
      .then((result) => {
        if (active) setModuleLessons(result.lessons);
      })
      .catch((requestError: unknown) => {
        if (active)
          setSequenceError(
            requestError instanceof Error
              ? requestError.message
              : t("errorGeneric"),
          );
      });
    return () => {
      active = false;
    };
  }, [lesson?.module.id, i18n.language, sequenceRetry, t]);

  const complete = async () => {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/progress/lessons/${id}/complete`, {
        method: "POST",
      });
      setLesson((current) =>
        current
          ? {
              ...current,
              progress: { status: "COMPLETED", lastPosition: null },
            }
          : current,
      );
    } catch (requestError) {
      if (requestError instanceof TypeError) {
        await queueLessonCompletion(id);
        setOffline(true);
        setLesson((current) =>
          current
            ? {
                ...current,
                progress: { status: "COMPLETED", lastPosition: null },
              }
            : current,
        );
      } else if (
        requestError instanceof ApiError &&
        requestError.status === 401
      ) {
        setError("Sign in to save your learning progress.");
      } else {
        setError(
          requestError instanceof Error
            ? requestError.message
            : t("errorGeneric"),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleBookmark = async () => {
    if (!id || !lesson) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/lessons/${id}/bookmark`, {
        method: lesson.bookmarked ? "DELETE" : "PUT",
      });
      setLesson({ ...lesson, bookmarked: !lesson.bookmarked });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("errorGeneric"),
      );
    } finally {
      setBusy(false);
    }
  };

  const lessonIndex =
    moduleLessons?.findIndex((item) => item.id === lesson?.id) ?? -1;
  const nextLesson =
    lessonIndex >= 0 ? moduleLessons?.[lessonIndex + 1] : undefined;
  const isCompleted = lesson?.progress?.status === "COMPLETED";
  const footerLabel = !isCompleted
    ? busy
      ? t("loading")
      : t("completeLesson")
    : nextLesson
      ? t("nextLesson")
      : t("quiz");
  const continueLesson = () => {
    if (!lesson || busy) return;
    if (!isCompleted) {
      void complete();
    } else if (nextLesson) {
      router.replace({
        pathname: "/lesson/[id]",
        params: { id: nextLesson.id },
      });
    } else {
      router.push({
        pathname: "/quiz/[lessonId]",
        params: { lessonId: lesson.id },
      });
    }
  };

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.safe}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: lesson?.translation?.title ?? t("readLesson"),
          headerBackTitle: lesson?.module.translation?.title ?? t("lessons"),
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
        {loading && (
          <ActivityIndicator color={colors.forest} style={styles.loading} />
        )}
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {sequenceError && (
          <View>
            <Text accessibilityRole="alert" style={styles.error}>
              {sequenceError}
            </Text>
            <Pressable
              onPress={() => setSequenceRetry((current) => current + 1)}
            >
              <Text style={styles.retry}>{t("tryAgain")}</Text>
            </Pressable>
          </View>
        )}
        {offline && <Text style={styles.offline}>{t("offline")}</Text>}
        {lesson?.translationFallback && (
          <Text style={styles.fallback}>{t("contentFallback")}</Text>
        )}
        {lesson?.translation && (
          <>
            <SabaeanDivider />
            <Text style={styles.module}>
              {lesson.module.translation?.title}
            </Text>
            <Text style={styles.title}>{lesson.translation.title}</Text>
            {lesson.estimatedDuration && (
              <Text style={styles.duration}>
                {lesson.estimatedDuration} {t("minutes")}
              </Text>
            )}
            {lesson.translation.introduction && (
              <Text style={styles.intro}>
                {lesson.translation.introduction}
              </Text>
            )}
            {lesson.translation.contentBlocks.map((block, index) => (
              <ContentBlock
                key={`${index}-${block.type}`}
                block={block}
                index={index}
                knowledgeVisible={knowledgeVisible}
                onToggleKnowledge={(key) =>
                  setKnowledgeVisible((current) => ({
                    ...current,
                    [key]: !current[key],
                  }))
                }
                t={t}
              />
            ))}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={styles.secondaryButton}
                onPress={() => void toggleBookmark()}
              >
                <Text style={styles.secondaryText}>
                  {lesson.bookmarked ? t("removeBookmark") : t("saveBookmark")}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
      {lesson && (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: busy || (isCompleted && moduleLessons === null),
            }}
            disabled={busy || (isCompleted && moduleLessons === null)}
            style={[
              styles.primaryButton,
              (busy || (isCompleted && moduleLessons === null)) &&
                styles.disabled,
            ]}
            onPress={continueLesson}
          >
            <Text style={styles.primaryText}>
              {isCompleted && moduleLessons === null
                ? t("loading")
                : footerLabel}
            </Text>
            {isCompleted && nextLesson && (
              <Text numberOfLines={1} style={styles.primarySubtitle}>
                {nextLesson.translation?.title ?? nextLesson.slug}
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

function ContentBlock({
  block,
  index,
  knowledgeVisible,
  onToggleKnowledge,
  t,
}: {
  block: Block;
  index: number;
  knowledgeVisible: Record<string, boolean>;
  onToggleKnowledge: (key: string) => void;
  t: (key: string) => string;
}) {
  if (block.type === "objectives") {
    return (
      <View style={[styles.block, styles.objectives]}>
        <Text style={styles.blockTitle}>የትምህርቱ ዋና ዓላማዎች</Text>
        {block.items.map((item, itemIndex) => (
          <Text key={`${itemIndex}-${item}`} style={styles.bullet}>
            • {item}
          </Text>
        ))}
      </View>
    );
  }
  if (block.type === "knowledge_check") {
    return (
      <View style={[styles.block, styles.knowledge]}>
        <Text style={styles.blockTitle}>{t("quiz")}</Text>
        {block.questions.map((question, questionIndex) => {
          const key = `${index}-${questionIndex}`;
          return (
            <View key={key} style={styles.checkQuestion}>
              <Text style={styles.body}>
                {questionIndex + 1}. {question.prompt}
              </Text>
              <Pressable onPress={() => onToggleKnowledge(key)}>
                <Text style={styles.reveal}>
                  {knowledgeVisible[key]
                    ? question.answer
                    : "Show answer / መልሱን አሳይ"}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    );
  }
  const titles: Record<
    Exclude<Block["type"], "objectives" | "knowledge_check" | "text">,
    string
  > = {
    example: "ምሳሌ",
    exercise: "ተግባራዊ ልምምድ",
    reflection: "የራስ-ነጸብራቅ",
    takeaway: "ዋና መልዕክት",
  };
  return (
    <View style={[styles.block, block.type === "takeaway" && styles.takeaway]}>
      {block.type !== "text" && (
        <Text style={styles.blockTitle}>{titles[block.type]}</Text>
      )}
      <Text style={styles.body}>{block.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 32 },
  loading: { marginTop: 40 },
  error: { color: colors.terracotta, marginBottom: 12 },
  retry: { color: colors.forest, fontWeight: "800", marginBottom: 12 },
  offline: {
    color: colors.terracotta,
    backgroundColor: "#F8E8E2",
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  fallback: { color: colors.terracotta, marginBottom: 12 },
  module: { color: colors.terracotta, fontWeight: "700" },
  title: {
    color: colors.ink,
    fontWeight: "800",
    fontSize: 28,
    lineHeight: 38,
    marginTop: 8,
  },
  duration: { color: colors.inkMuted, marginTop: 8 },
  intro: {
    color: "#5B5F59",
    fontSize: 17,
    lineHeight: 27,
    marginTop: 20,
    marginBottom: 8,
  },
  block: { paddingVertical: 16 },
  objectives: {
    backgroundColor: colors.parchmentSubtle,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 16,
    marginTop: 20,
  },
  knowledge: {
    backgroundColor: colors.terracottaMuted,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: `${colors.terracotta}30`,
    padding: 16,
    marginTop: 12,
  },
  takeaway: {
    backgroundColor: colors.forestMuted,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    padding: 16,
    marginTop: 8,
  },
  blockTitle: {
    color: colors.forest,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 8,
  },
  body: { color: colors.ink, fontSize: 16, lineHeight: 27 },
  bullet: { color: colors.ink, fontSize: 15, lineHeight: 24, marginTop: 5 },
  checkQuestion: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#DED7E8",
  },
  reveal: {
    color: colors.forest,
    fontWeight: "700",
    marginTop: 8,
    lineHeight: 22,
  },
  actions: { gap: 10, marginTop: 22 },
  primaryButton: {
    backgroundColor: colors.forest,
    borderRadius: 15,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  primaryText: { color: "white", fontWeight: "800", fontSize: 16 },
  primarySubtitle: {
    color: colors.parchmentCard,
    fontSize: 12,
    opacity: 0.85,
    marginTop: 2,
  },
  disabled: { opacity: 0.65 },
  secondaryButton: {
    backgroundColor: colors.parchmentCard,
    borderWidth: 1,
    borderColor: colors.forest,
    borderRadius: 15,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.supportingNeutral,
    borderTopWidth: 1,
    borderTopColor: colors.parchmentBorder,
  },
});
