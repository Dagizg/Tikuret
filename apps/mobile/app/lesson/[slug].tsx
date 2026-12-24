import { useEffect, useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import {
  getLessonStages,
  isLessonStageUnlocked,
  lessonStageNames,
  lessonUrlSlug,
  type LessonStage,
} from "@tikuret/contracts";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import {
  WEB_PAGE_MAX_WIDTH,
  WEB_PAGE_PADDING,
} from "../../components/webLayoutMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { BookmarkButton } from "../../components/BookmarkButton";
import { LessonCompleteOverlay } from "../../components/LessonCompleteOverlay";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { useResponsive } from "../../hooks/useResponsive";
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
    completedStages: string[];
    reflection: string | null;
  } | null;
  bookmarked: boolean;
  contentBookmarks?: {
    TAKEAWAY: boolean;
    BRAIN_HACK: boolean;
    REFLECTION: boolean;
  };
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
  const { slug: id, stage: rawStage } = useLocalSearchParams<{
    slug: string;
    stage?: string;
  }>();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const { isWeb, isTablet, isDesktop } = useResponsive();
  const isWebLarge = isWeb && (isTablet || isDesktop);
  const stageParam = Array.isArray(rawStage) ? rawStage[0] : rawStage;
  const stage = lessonStageNames.find((item) => item === stageParam) ?? "reading";
  const stageTitle =
    stage === "reading"
      ? t("lessonContent")
      : stage === "takeaway"
        ? t("lessonTakeaway")
        : t("lessonReflection");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [stageQueued, setStageQueued] = useState(false);
  const [reflectionText, setReflectionText] = useState("");
  const [knowledgeVisible, setKnowledgeVisible] = useState<
    Record<string, boolean>
  >({});
  const [moduleLessons, setModuleLessons] = useState<ModuleLesson[] | null>(
    null,
  );
  const [sequenceError, setSequenceError] = useState<string | null>(null);
  const [sequenceRetry, setSequenceRetry] = useState(0);
  const [showComplete, setShowComplete] = useState(false);
  const [afterComplete, setAfterComplete] = useState<"quiz" | "reflection" | "exit" | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    setLesson(null);
    setStageQueued(false);
    setReflectionText("");
    apiRequest<Lesson>(`/api/v1/lessons/${id}?locale=${i18n.language}`)
      .then((result) => {
        if (active) {
          setLesson(result);
          setReflectionText(result.progress?.reflection ?? "");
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
    if (!lesson) return;
    const lessonId = lesson.id;
    setBusy(true);
    setError(null);
    const reflectionValue = completedStage === "reflection"
      ? reflectionText.trim()
      : undefined;
    try {
      await apiRequest(`/api/v1/progress/lessons/${lessonId}/stages/${completedStage}/complete`, {
        method: "POST",
        ...(reflectionValue !== undefined
          ? { body: JSON.stringify({ reflection: reflectionValue }) }
          : {}),
      });
      setLesson((current) =>
        current
          ? {
              ...current,
              progress: {
                status: completedStage === "reflection"
                  ? "COMPLETED"
                  : current.progress?.status ?? "IN_PROGRESS",
                completedStages: [
                  ...new Set([
                    ...(current.progress?.completedStages ?? []),
                    completedStage,
                  ]),
                ],
                reflection: reflectionValue !== undefined
                  ? reflectionValue || null
                  : current.progress?.reflection ?? null,
              },
            }
          : current,
      );
      return true;
    } catch (requestError) {
      if (requestError instanceof TypeError) {
        await queueLessonStage(lessonId, completedStage, reflectionValue);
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
                  completedStages: [
                    ...new Set([
                      ...(current.progress?.completedStages ?? []),
                      completedStage,
                    ]),
                  ],
                  reflection: reflectionValue !== undefined
                    ? reflectionValue || null
                    : current.progress?.reflection ?? null,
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
    if (!lesson) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/lessons/${lesson.id}/bookmark`, {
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

  const toggleContentBookmark = async (
    type: "TAKEAWAY" | "BRAIN_HACK" | "REFLECTION",
  ) => {
    if (!lesson) return;
    setBusy(true);
    setError(null);
    const current = {
      TAKEAWAY: lesson.contentBookmarks?.TAKEAWAY ?? false,
      BRAIN_HACK: lesson.contentBookmarks?.BRAIN_HACK ?? false,
      REFLECTION: lesson.contentBookmarks?.REFLECTION ?? false,
    };
    try {
      await apiRequest(`/api/v1/lessons/${lesson.id}/content-bookmarks/${type}`, {
        method: current[type] ? "DELETE" : "PUT",
      });
      setLesson((existing) =>
        existing
          ? {
              ...existing,
              contentBookmarks: {
                TAKEAWAY: existing.contentBookmarks?.TAKEAWAY ?? false,
                BRAIN_HACK: existing.contentBookmarks?.BRAIN_HACK ?? false,
                REFLECTION: existing.contentBookmarks?.REFLECTION ?? false,
                [type]: !current[type],
              },
            }
          : existing,
      );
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
  const isTakeaway = stage === "takeaway";
  const showBackOnly = isTakeaway || stage === "reflection";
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
        pathname: "/lesson/[slug]",
        params: {
          slug: lessonUrlSlug(lesson.translation?.title, lesson.slug),
          stage: "takeaway",
        },
      });
    } else if (stage === "takeaway") {
      setAfterComplete(hasQuiz ? "quiz" : "reflection");
      setShowComplete(true);
    } else {
      setAfterComplete("exit");
      setShowComplete(true);
    }
  };
  const finishLessonComplete = () => {
    setShowComplete(false);
    const next = afterComplete;
    setAfterComplete(null);
    if (!lesson || !next) return;
    if (next === "quiz") {
      router.replace({
        pathname: "/quiz/[lessonId]",
        params: {
          lessonId: lesson.id,
          lessonSlug: lessonUrlSlug(lesson.translation?.title, lesson.slug),
        },
      });
    } else if (next === "reflection") {
      router.replace({
        pathname: "/lesson/[slug]",
        params: {
          slug: lessonUrlSlug(lesson.translation?.title, lesson.slug),
          stage: "reflection",
        },
      });
    } else {
      // Go on with the next lesson of the same module instead of leaving.
      const ordered = [...(moduleLessons ?? [])].sort(
        (a, b) => a.order - b.order,
      );
      const currentIndex = ordered.findIndex((item) => item.id === lesson.id);
      const nextLesson = currentIndex >= 0 ? ordered[currentIndex + 1] : undefined;
      if (nextLesson) {
        router.replace({
          pathname: "/lesson/[slug]",
          params: {
            slug: lessonUrlSlug(nextLesson.translation?.title, nextLesson.slug),
            stage: "reading",
          },
        });
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(tabs)/learn");
      }
    }
  };
  const goBack = () => {
    setShowComplete(false);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/learn");
    }
  };

  return (
    <SafeAreaView edges={["top", "left", "right", "bottom"]} style={styles.safe}>
      {showBackOnly && (
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <StatusBar style="light" />
          <View style={styles.topBarRow}>
            <Pressable
              accessibilityRole="button"
              onPress={goBack}
              style={styles.backButton}
            >
              <Text style={styles.backText}>← {t("back")}</Text>
            </Pressable>
            {isTakeaway ? (
              <BookmarkButton
                bookmarked={lesson?.contentBookmarks?.TAKEAWAY ?? false}
                onPress={() => void toggleContentBookmark("TAKEAWAY")}
                label={
                  lesson?.contentBookmarks?.TAKEAWAY
                    ? t("removeBookmark")
                    : t("saveBookmark")
                }
                color={colors.parchmentCard}
                disabled={busy || !lesson}
              />
            ) : stage === "reflection" ? (
              <BookmarkButton
                bookmarked={lesson?.contentBookmarks?.REFLECTION ?? false}
                onPress={() => void toggleContentBookmark("REFLECTION")}
                label={
                  lesson?.contentBookmarks?.REFLECTION
                    ? t("removeBookmark")
                    : t("saveBookmark")
                }
                color={colors.parchmentCard}
                disabled={busy || !lesson}
              />
            ) : null}
          </View>
        </View>
      )}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {showBackOnly ? (
          <View style={styles.topBarSpacer} />
        ) : (
          <View style={styles.headerSpacer} />
        )}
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
            {!showBackOnly && (
              <>
                <SabaeanDivider />
                <Text style={styles.module}>
                  {lesson.module.translation?.title}
                </Text>
                <Text style={styles.stageLabel}>{stageTitle}</Text>
              </>
            )}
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
                      brainHackBookmarked={
                        lesson.contentBookmarks?.BRAIN_HACK ?? false
                      }
                      onToggleBrainHack={() =>
                        void toggleContentBookmark("BRAIN_HACK")
                      }
                      bookmarkBusy={busy}
                      t={t}
                    />
                  ))}
              </>
            )}
            {stageUnlocked && stage === "takeaway" && (
              <View style={styles.takeawayCard}>
                <Text style={styles.takeawayQuote}>“</Text>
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
                <TextInput
                  value={reflectionText}
                  onChangeText={setReflectionText}
                  placeholder={t("reflectionPlaceholder")}
                  placeholderTextColor={colors.inkMuted}
                  multiline
                  editable={!busy}
                  style={styles.reflectionInput}
                />
              </View>
            )}
          </>
        )}
      </ScrollView>
      {lesson && (
        <View
          style={[
            styles.footer,
            { paddingHorizontal: pagePadding },
            isWebLarge && {
              width: "100%" as const,
              maxWidth: isDesktop
                ? WEB_PAGE_MAX_WIDTH.desktop
                : WEB_PAGE_MAX_WIDTH.tablet,
              alignSelf: "center" as const,
              paddingHorizontal: isDesktop
                ? WEB_PAGE_PADDING.desktop
                : WEB_PAGE_PADDING.tablet,
            },
          ]}
        >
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
      <LessonCompleteOverlay
        visible={showComplete}
        onDone={finishLessonComplete}
      />
      {!showBackOnly && (
        <PageStickyHeader
          scrollY={scrollY}
          title={lesson?.translation?.title ?? t("readLesson")}
          subtitle={stageTitle}
          onBack={goBack}
          backLabel={t("back")}
          rightAction={
            stage === "reading" && lesson ? (
              <BookmarkButton
                bookmarked={lesson.bookmarked}
                onPress={() => void toggleBookmark()}
                label={
                  lesson.bookmarked ? t("removeBookmark") : t("saveBookmark")
                }
                color={colors.parchmentCard}
                disabled={busy}
              />
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

function ContentBlock({
  block,
  index,
  knowledgeVisible,
  onToggleKnowledge,
  brainHackBookmarked,
  onToggleBrainHack,
  bookmarkBusy,
  t,
}: {
  block: Block;
  index: number;
  knowledgeVisible: Record<string, boolean>;
  onToggleKnowledge: (key: string) => void;
  brainHackBookmarked: boolean;
  onToggleBrainHack: () => void;
  bookmarkBusy: boolean;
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
  if (block.type === "exercise") {
    return (
      <View style={styles.block}>
        <View style={styles.blockHeaderRow}>
          <Text style={styles.blockTitle}>{t("blockExercise")}</Text>
          <BookmarkButton
            bookmarked={brainHackBookmarked}
            onPress={onToggleBrainHack}
            label={brainHackBookmarked ? t("removeBookmark") : t("saveBookmark")}
            disabled={bookmarkBusy}
          />
        </View>
        <Text style={styles.body}>{block.text}</Text>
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
  content: { paddingBottom: 32 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: colors.forest,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  topBarSpacer: { height: 62 },
  topBarRow: {
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    height: 42,
    justifyContent: "center",
    paddingRight: 12,
  },
  backText: { color: colors.parchmentCard, fontSize: 16, fontWeight: "800" },
  loading: { marginTop: 40 },
  error: { color: colors.terracotta, marginBottom: 12 },
  retry: { color: colors.forest, fontWeight: "800", marginBottom: 12 },
  offline: {
    color: colors.terracotta,
    backgroundColor: colors.terracottaMuted,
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
  duration: { color: colors.inkMuted, marginTop: 12 },
  intro: {
    color: colors.inkMuted,
    fontSize: 17,
    lineHeight: 27,
    marginTop: 20,
    marginBottom: 8,
  },
  block: { paddingVertical: 16 },
  objectives: {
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
  takeawayQuote: {
    color: colors.forest,
    fontSize: 84,
    lineHeight: 84,
    fontWeight: "900",
    textAlign: "center",
  },
  takeawayText: {
    color: colors.forest,
    fontSize: 22,
    lineHeight: 34,
    fontWeight: "800",
    textAlign: "center",
  },
  reflectionCard: {
    marginTop: 8,
  },
  reflectionPrompt: {
    color: colors.forest,
    fontSize: 26,
    lineHeight: 37,
    fontWeight: "800",
    paddingVertical: 10,
  },
  reflectionInput: {
    minHeight: 120,
    borderRadius: 16,
    backgroundColor: colors.supportingNeutral,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 12,
    marginTop: 12,
    color: colors.ink,
    fontSize: 16,
    lineHeight: 25,
    textAlignVertical: "top",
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
  blockHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  body: { color: colors.ink, fontSize: 16, lineHeight: 27 },
  bullet: { color: colors.ink, fontSize: 15, lineHeight: 24, marginTop: 5 },
  checkQuestion: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.parchmentBorder,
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
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.supportingNeutral,
    borderTopWidth: 1,
    borderTopColor: colors.parchmentBorder,
  },
});
