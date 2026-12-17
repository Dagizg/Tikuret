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
import {
  getLessonStages,
  isLessonStageUnlocked,
  lessonStageNames,
  type LessonStage,
} from "@tikuret/contracts";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import {
  ApiError,
  apiRequest,
  isOffline,
  queueLessonStage,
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
  progress: {
    status: string;
    lastPosition: number | null;
    completedStages: string[];
  } | null;
  bookmarked: boolean;
};
type ModuleLesson = {
  id: string;
  order: number;
  slug: string;
  hasQuiz: boolean;
  translation: { title: string } | null;
  progress: {
    status: string;
    completedStages: string[];
  } | null;
};
type ModuleLessons = { lessons: ModuleLesson[] };

export default function LessonScreen() {
  const { id, stage: rawStage } = useLocalSearchParams<{
    id: string;
    stage?: string;
  }>();
  const { t, i18n } = useTranslation();
  const stageParam = Array.isArray(rawStage) ? rawStage[0] : rawStage;
  const stage = lessonStageNames.find((item) => item === stageParam) ?? "reading";
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [stageQueued, setStageQueued] = useState(false);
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
    setStageQueued(false);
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

  const completeStage = async (completedStage: LessonStage) => {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/progress/lessons/${id}/stages/${completedStage}/complete`, {
        method: "POST",
      });
      setLesson((current) =>
        current
          ? {
              ...current,
              progress: {
                status: completedStage === "reflection"
                  ? "COMPLETED"
                  : current.progress?.status ?? "IN_PROGRESS",
                lastPosition: current.progress?.lastPosition ?? null,
                completedStages: [
                  ...new Set([
                    ...(current.progress?.completedStages ?? []),
                    completedStage,
                  ]),
                ],
              },
            }
          : current,
      );
      return true;
    } catch (requestError) {
      if (requestError instanceof TypeError) {
        await queueLessonStage(id, completedStage);
        setOffline(true);
        setStageQueued(true);
        setLesson((current) =>
          current
            ? {
                ...current,
                progress: {
                  status: completedStage === "reflection"
                    ? "COMPLETED"
                    : current.progress?.status ?? "IN_PROGRESS",
                  lastPosition: current.progress?.lastPosition ?? null,
                  completedStages: [
                    ...new Set([
                      ...(current.progress?.completedStages ?? []),
                      completedStage,
                    ]),
                  ],
                },
              }
            : current,
        );
        return true;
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
      return false;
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
  const moduleLesson =
    lessonIndex >= 0 ? moduleLessons?.[lessonIndex] : undefined;
  const hasQuiz = moduleLesson?.hasQuiz ?? false;
  const progressRecords = [lesson?.progress, moduleLesson?.progress];
  const completedStages = progressRecords.some(
    (progress) => progress?.status === "COMPLETED",
  )
    ? getLessonStages(hasQuiz)
    : [...new Set(progressRecords.flatMap((progress) => progress?.completedStages ?? []))];
  const earlierLessonsCompleted = Boolean(
    moduleLessons
    && lessonIndex >= 0
    && moduleLessons.slice(0, lessonIndex)
      .every((item) => item.progress?.status === "COMPLETED"),
  );
  const stageUnlocked = Boolean(
    moduleLesson
    && earlierLessonsCompleted
    && isLessonStageUnlocked(stage, completedStages, hasQuiz),
  );
  const takeawayText = lesson?.translation?.keyTakeaway?.trim()
    || lesson?.translation?.contentBlocks
      .flatMap((block) => block.type === "takeaway" ? [block.text] : [])
      .join("\n\n");
  const reflectionPrompts = lesson?.translation?.contentBlocks
    .flatMap((block) => block.type === "reflection" ? [block.text] : []) ?? [];
  const continueStage = async () => {
    if (!lesson || busy || !stageUnlocked) return;
    const saved = await completeStage(stage);
    if (!saved) return;
    if (stage === "reading") {
      router.replace({
        pathname: "/lesson/[id]",
        params: { id: lesson.id, stage: "takeaway" },
      });
    } else {
      router.back();
    }
  };

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.safe}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: lesson
            ? `${stage === "reading" ? t("lessonContent") : stage === "takeaway" ? t("lessonTakeaway") : t("lessonReflection")} · ${lesson.translation?.title ?? t("readLesson")}`
            : t("readLesson"),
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
        {lesson && moduleLessons === null && !sequenceError && (
          <ActivityIndicator color={colors.forest} style={styles.loading} />
        )}
        {offline && (
          <Text style={styles.offline}>
            {stageQueued ? t("lessonStageQueued") : t("offline")}
          </Text>
        )}
        {lesson?.translationFallback && (
          <Text style={styles.fallback}>{t("contentFallback")}</Text>
        )}
        {lesson?.translation && (
          <>
            <SabaeanDivider />
            <Text style={styles.module}>
              {lesson.module.translation?.title}
            </Text>
            <Text style={styles.stageLabel}>
              {stage === "reading"
                ? t("lessonContent")
                : stage === "takeaway"
                  ? t("lessonTakeaway")
                  : t("lessonReflection")}
            </Text>
            <Text style={styles.title}>{lesson.translation.title}</Text>
            {!stageUnlocked && moduleLessons !== null && (
              <View style={styles.lockedCard}>
                <Text style={styles.lockedText}>{t("lessonSequenceLocked")}</Text>
              </View>
            )}
            {stageUnlocked && stage === "reading" && (
              <>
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
                {lesson.translation.contentBlocks
                  .filter((block) =>
                    block.type !== "takeaway"
                    && block.type !== "reflection"
                    && block.type !== "knowledge_check",
                  )
                  .map((block, index) => (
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
            {stageUnlocked && stage === "takeaway" && (
              <View style={styles.takeawayCard}>
                <Text style={styles.takeawayText}>
                  {takeawayText || t("takeawayUnavailable")}
                </Text>
              </View>
            )}
            {stageUnlocked && stage === "reflection" && (
              <View style={styles.reflectionCard}>
                {reflectionPrompts.length
                  ? reflectionPrompts.map((prompt, index) => (
                      <Text key={`${index}-${prompt}`} style={styles.reflectionPrompt}>
                        {prompt}
                      </Text>
                    ))
                  : <Text style={styles.reflectionPrompt}>{t("reflectionPromptFallback")}</Text>}
              </View>
            )}
          </>
        )}
      </ScrollView>
      {lesson && (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: busy || moduleLessons === null || !stageUnlocked,
            }}
            disabled={busy || moduleLessons === null || !stageUnlocked}
            style={[
              styles.primaryButton,
              (busy || moduleLessons === null || !stageUnlocked) &&
                styles.disabled,
            ]}
            onPress={() => void continueStage()}
          >
            <Text style={styles.primaryText}>
              {busy || moduleLessons === null
                ? t("loading")
                : stage === "reading"
                  ? t("continueLesson")
                  : t("lessonDone")}
            </Text>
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
        <Text style={styles.blockTitle}>{t("learningObjectives")}</Text>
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
                    : t("showAnswer")}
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
    example: t("blockExample"),
    exercise: t("blockExercise"),
    reflection: t("lessonReflection"),
    takeaway: t("lessonTakeaway"),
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
  stageLabel: {
    color: colors.terracotta,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 16,
    letterSpacing: 0.4,
  },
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
  takeawayCard: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.forestMuted,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    padding: 24,
    marginTop: 24,
  },
  takeawayText: {
    color: colors.forest,
    fontSize: 24,
    lineHeight: 36,
    fontWeight: "800",
    textAlign: "center",
  },
  reflectionCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 18,
    marginTop: 20,
  },
  reflectionPrompt: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 29,
    paddingVertical: 8,
  },
  lockedCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 18,
    marginTop: 24,
  },
  lockedText: { color: colors.inkMuted, lineHeight: 23, fontWeight: "700" },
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
