import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  router,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Animated,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Svg, { Path } from "react-native-svg";
import { colors } from "@tikuret/design-tokens";
import {
  getLessonStages,
  isLessonStageUnlocked,
  lessonUrlSlug,
  nextLessonStage,
  type LessonStage,
  type ModuleCardType,
} from "@tikuret/contracts";
import { ModuleThumbnail } from "../../components/ModuleThumbnail";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import {
  WEB_PAGE_MAX_WIDTH,
  WEB_PAGE_PADDING,
} from "../../components/webLayoutMetrics";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { useResponsive } from "../../hooks/useResponsive";
import { apiRequest } from "../../services/api";

const HERO_HEIGHT = 300;
const STICKY_THRESHOLD = HERO_HEIGHT / 2;
const STICKY_REVEAL_START = STICKY_THRESHOLD - 16;
const FLOATING_BACK_FADE_START = STICKY_REVEAL_START - 16;
const MODULE_BODY_OVERLAP = 28;
const MODULE_BODY_PADDING_TOP = 24;
const FLOATING_BACK_BUTTON_SIZE = 42;
const FLOATING_BACK_BUTTON_TOP = 5;
const ZIG_GAP = 36;
const ZIG_CARD_RATIO = 0.62;
const ZIG_CARD_MAX_WIDTH = 640;
const ZIG_EDGE_INSET_RATIO = 0.06;
const ZIG_EDGE_INSET_MIN = 16;
const ZIG_EDGE_INSET_MAX = 56;
const ZIG_CORNER_RADIUS = 18;
const ZIG_STROKE = 2;

function completedStagesFor(lesson: Lesson) {
  return lesson.progress?.status === "COMPLETED"
    ? getLessonStages(lesson.hasQuiz)
    : (lesson.progress?.completedStages ?? []);
}

function stageLabel(stage: LessonStage, t: (key: string) => string) {
  switch (stage) {
    case "reading":
      return t("lessonContent");
    case "takeaway":
      return t("lessonTakeaway");
    case "quiz":
      return t("quiz");
    case "reflection":
      return t("lessonReflection");
  }
}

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
  hasQuiz: boolean;
  progress: {
    status: string;
    lastPosition: number | null;
    completedStages: string[];
  } | null;
};
type ModuleCard = {
  id: string;
  type: ModuleCardType;
  order: number;
  title: string;
  description: string;
  contentLocale?: string | null;
  translationFallback?: boolean;
  lessonId?: string;
  quizId?: string;
};
type Module = {
  id: string;
  slug: string;
  order: number;
  estimatedDuration: number | null;
  translation: Translation | null;
  translationFallback: boolean;
  cardFlow?: ModuleCard[];
  lessons: Lesson[];
};

function cardTypeLabel(type: ModuleCardType, t: (key: string) => string) {
  switch (type) {
    case "LESSON":
      return t("cardTypeLesson");
    case "REFLECTION":
      return t("cardTypeReflection");
    case "BRAIN_HACK":
      return t("cardTypeBrainHack");
    case "QUIZ":
      return t("cardTypeQuiz");
  }
}

export default function ModuleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, i18n } = useTranslation();
  const { isWeb, isTablet, isDesktop, isLargeScreen } = useResponsive();
  const isWebLarge = isWeb && (isTablet || isDesktop);
  const pagePadding = usePageContentPadding();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [module, setModule] = useState<Module | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stickyHeaderVisible, setStickyHeaderVisible] = useState(false);
  const [flowWidth, setFlowWidth] = useState(0);
  const [cardHeights, setCardHeights] = useState<Record<string, number>>({});
  const scrollY = useRef(new Animated.Value(0)).current;
  const floatingBackOpacity = scrollY.interpolate({
    inputRange: [FLOATING_BACK_FADE_START, STICKY_REVEAL_START],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const stickyHeaderOpacity = scrollY.interpolate({
    inputRange: [STICKY_REVEAL_START, STICKY_THRESHOLD],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const title = module?.translation?.title ?? module?.slug ?? t("lessons");
  const firstIncompleteLesson = module?.lessons.find(
    (lesson) => lesson.progress?.status !== "COMPLETED",
  );
  const actionLesson = firstIncompleteLesson ?? module?.lessons[0];
  const actionStages = actionLesson ? completedStagesFor(actionLesson) : [];
  const actionStage = actionLesson
    ? (nextLessonStage(actionStages, actionLesson.hasQuiz) ?? "reading")
    : "reading";
  const allLessonsCompleted =
    Boolean(module?.lessons.length) && !firstIncompleteLesson;
  const actionLabel = allLessonsCompleted
    ? t("reviewLessons")
    : firstIncompleteLesson?.progress?.status === "IN_PROGRESS"
      ? t("continueLesson")
      : t("startLesson");
  const flowCards = (module?.cardFlow ?? []).filter(
    (card) => card.type !== "REFLECTION",
  );
  const hasFlow = flowCards.length > 0;
  const zigZag = isLargeScreen && flowWidth > 0;
  const zigCardWidth = Math.min(
    flowWidth * ZIG_CARD_RATIO,
    ZIG_CARD_MAX_WIDTH,
  );
  const zigEdgeInset = Math.min(
    Math.max(flowWidth * ZIG_EDGE_INSET_RATIO, ZIG_EDGE_INSET_MIN),
    ZIG_EDGE_INSET_MAX,
  );
  const recordCardHeight = (cardId: string, height: number) => {
    setCardHeights((previous) =>
      previous[cardId] === height
        ? previous
        : { ...previous, [cardId]: height },
    );
  };
  const renderConnector = (
    prevIndex: number,
    currentId: string,
  ): ReactNode => {
    const prevId = flowCards[prevIndex]?.id;
    const prevHeight = prevId ? cardHeights[prevId] : undefined;
    const currentHeight = cardHeights[currentId];
    if (!zigZag || !prevHeight || !currentHeight) return null;
    const prevIsLeft = prevIndex % 2 === 0;
    const topY = prevHeight / 2;
    const bottomY = ZIG_GAP + prevHeight + currentHeight / 2;
    const radius = Math.min(ZIG_CORNER_RADIUS, (bottomY - topY) / 2);
    const leftCardLeft = zigEdgeInset;
    const leftCardRight = zigEdgeInset + zigCardWidth;
    const rightCardLeft = flowWidth - zigEdgeInset - zigCardWidth;
    const rightCardRight = flowWidth - zigEdgeInset;
    const railX = prevIsLeft ? flowWidth - ZIG_STROKE / 2 : ZIG_STROKE / 2;
    const exitX = prevIsLeft ? leftCardRight : rightCardLeft;
    const entryX = prevIsLeft ? rightCardRight : leftCardLeft;
    const dir = prevIsLeft ? -1 : 1;
    const path = [
      `M ${exitX} ${topY}`,
      `L ${railX + dir * radius} ${topY}`,
      `Q ${railX} ${topY} ${railX} ${topY + radius}`,
      `L ${railX} ${bottomY - radius}`,
      `Q ${railX} ${bottomY} ${railX + dir * radius} ${bottomY}`,
      `L ${entryX} ${bottomY}`,
    ].join(" ");
    return (
      <Svg
        pointerEvents="none"
        width={flowWidth}
        height={bottomY + currentHeight / 2}
        style={[
          styles.zigConnector,
          { top: -(ZIG_GAP + prevHeight) },
        ]}
      >
        <Path
          d={path}
          fill="none"
          stroke={colors.forest}
          strokeWidth={ZIG_STROKE}
          strokeLinecap="round"
          strokeDasharray="0.5 5.5"
        />
      </Svg>
    );
  };
  const lessonById = new Map(
    (module?.lessons ?? []).map((lesson) => [lesson.id, lesson]),
  );
  const priorLessonCardsCompleted = (
    cardIndex: number,
    excludeLessonId?: string,
  ) =>
    flowCards
      .slice(0, cardIndex)
      .filter(
        (card) =>
          card.type === "LESSON" && card.lessonId !== excludeLessonId,
      )
      .every(
        (card) =>
          card.lessonId !== undefined &&
          lessonById.get(card.lessonId)?.progress?.status === "COMPLETED",
      );
  const openFlowLesson = (lesson: Lesson) => {
    const stages = completedStagesFor(lesson);
    const nextStage =
      nextLessonStage(stages, lesson.hasQuiz) ?? "reading";
    if (nextStage === "quiz") {
      router.push({
        pathname: "/quiz/[lessonId]",
        params: {
          lessonId: lesson.id,
          lessonSlug: lessonUrlSlug(lesson.translation?.title, lesson.slug),
        },
      });
      return;
    }
    router.push({
      pathname: "/lesson/[slug]",
      params: {
        slug: lessonUrlSlug(lesson.translation?.title, lesson.slug),
        stage: nextStage,
      },
    });
  };
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = event.nativeEvent.contentOffset.y;
      scrollY.setValue(offsetY);
      setStickyHeaderVisible(offsetY > STICKY_THRESHOLD);
    },
    [scrollY],
  );
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/learn");
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!slug) return;
      let active = true;
      apiRequest<Module>(
        `/api/v1/modules/${slug}?locale=${i18n.language}`,
      )
        .then((result) => {
          if (active) {
            setModule(result);
            setError(null);
          }
        })
        .catch((requestError: unknown) => {
          if (active) {
            setError(
              requestError instanceof Error
                ? requestError.message
                : t("errorGeneric"),
            );
          }
        });
      return () => {
        active = false;
      };
    }, [slug, i18n.language, t]),
  );

  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={styles.safe}>
      <StatusBar style="light" />
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {!module && !error && (
          <ActivityIndicator color={colors.forest} style={styles.loading} />
        )}
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {module && isWebLarge && (
          <View style={{ height: STICKY_HEADER_SPACER_HEIGHT }} />
        )}
        {module && (
          <>
            {!isWebLarge && (
              <View style={[styles.hero, { width, height: HERO_HEIGHT }]}>
                <ModuleThumbnail
                  order={module.order}
                  width={width}
                  height={HERO_HEIGHT}
                  borderRadius={0}
                />
                <View pointerEvents="none" style={styles.heroScrim} />
                <View pointerEvents="none" style={styles.heroTitle}>
                  <Text style={styles.heroEyebrow}>
                    {t("moduleNumber", { order: module.order })}
                  </Text>
                  <Text numberOfLines={2} style={styles.heroTitleText}>
                    {title}
                  </Text>
                </View>
              </View>
            )}
            <View
              style={[
                styles.moduleBody,
                { paddingHorizontal: pagePadding },
                isWebLarge && styles.moduleBodyWeb,
              ]}
            >
              {module.translationFallback && (
                <Text style={styles.fallback}>{t("contentFallback")}</Text>
              )}
              {module.translation?.description ? (
                <Text style={styles.description}>
                  {module.translation.description}
                </Text>
              ) : null}
              {module.translation?.objectives?.length ? (
                <View style={styles.objectives}>
                  <Text style={styles.objectivesTitle}>
                    {t("learningObjectives")}
                  </Text>
                  {module.translation.objectives.map((objective, index) => (
                    <Text
                      key={`${index}-${objective}`}
                      style={styles.objective}
                    >
                      • {objective}
                    </Text>
                  ))}
                </View>
              ) : null}
              {hasFlow ? (
                <>
                  <Text style={styles.sectionTitle}>{t("learningFlow")}</Text>
                  {flowCards.some((card) => card.translationFallback) && (
                    <Text style={styles.fallback}>{t("contentFallback")}</Text>
                  )}
                  <View
                    style={styles.flowList}
                    onLayout={(event) =>
                      setFlowWidth(event.nativeEvent.layout.width)
                    }
                  >
                  {flowCards.map((card, cardIndex) => {
                    const typeLabel = cardTypeLabel(card.type, t);
                    const description = card.description?.trim();
                    const cardIsLeft = cardIndex % 2 === 0;
                    const zigCardStyle = zigZag
                      ? {
                          width: zigCardWidth,
                          alignSelf: cardIsLeft
                            ? ("flex-start" as const)
                            : ("flex-end" as const),
                          marginLeft: cardIsLeft ? zigEdgeInset : 0,
                          marginRight: cardIsLeft ? 0 : zigEdgeInset,
                          marginBottom: 0,
                        }
                      : null;
                    const wrapCard = (node: ReactNode) => (
                      <View
                        key={card.id}
                        style={[styles.flowItem, zigZag && styles.flowItemZig]}
                      >
                        {zigZag && cardIndex > 0
                          ? renderConnector(cardIndex - 1, card.id)
                          : null}
                        {node}
                      </View>
                    );
                    const onCardLayout = (height: number) =>
                      recordCardHeight(card.id, height);
                    if (card.type === "LESSON") {
                      const lesson = card.lessonId
                        ? lessonById.get(card.lessonId)
                        : undefined;
                      const unlocked = priorLessonCardsCompleted(
                        cardIndex,
                        card.lessonId,
                      );
                      const completed =
                        lesson?.progress?.status === "COMPLETED";
                      const lessonTitle =
                        lesson?.translation?.title ?? lesson?.slug ?? "";
                      return wrapCard(
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ disabled: !lesson || !unlocked }}
                          disabled={!lesson || !unlocked}
                          onLayout={(event) =>
                            onCardLayout(event.nativeEvent.layout.height)
                          }
                          style={[
                            styles.flowCard,
                            styles.flowCardLesson,
                            (!lesson || !unlocked) && styles.stageCardLocked,
                            zigCardStyle,
                          ]}
                          onPress={() => {
                            if (lesson) openFlowLesson(lesson);
                          }}
                        >
                          <View style={styles.flowCardHeader}>
                            <Text style={styles.flowBadge}>{typeLabel}</Text>
                            <Text style={styles.flowStatus}>
                              {completed
                                ? t("completed")
                                : unlocked
                                  ? t("lessonReady")
                                  : t("lessonLocked")}
                            </Text>
                          </View>
                          <Text style={styles.flowTitle}>
                            {card.title || lessonTitle}
                          </Text>
                          {description ||
                          (lessonTitle && lessonTitle !== card.title) ? (
                            <Text style={styles.flowDescription}>
                              {description || lessonTitle}
                            </Text>
                          ) : null}
                        </Pressable>,
                      );
                    }
                    if (card.type === "QUIZ") {
                      const lesson = card.lessonId
                        ? lessonById.get(card.lessonId)
                        : undefined;
                      const quizUnlocked =
                        lesson !== undefined &&
                        (lesson.progress?.status === "COMPLETED" ||
                          isLessonStageUnlocked(
                            "quiz",
                            completedStagesFor(lesson),
                            lesson.hasQuiz,
                          ));
                      const quizCompleted =
                        lesson !== undefined &&
                        completedStagesFor(lesson).includes("quiz");
                      const unlocked =
                        Boolean(lesson && card.quizId && quizUnlocked) &&
                        priorLessonCardsCompleted(cardIndex, lesson?.id);
                      return wrapCard(
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ disabled: !unlocked }}
                          disabled={!unlocked}
                          onLayout={(event) =>
                            onCardLayout(event.nativeEvent.layout.height)
                          }
                          style={[
                            styles.flowCard,
                            styles.flowCardQuiz,
                            !unlocked && styles.stageCardLocked,
                            zigCardStyle,
                          ]}
                          onPress={() => {
                            if (lesson && unlocked) {
                              router.push({
                                pathname: "/quiz/[lessonId]",
                                params: {
                                  lessonId: lesson.id,
                                  lessonSlug: lessonUrlSlug(
                                    lesson.translation?.title,
                                    lesson.slug,
                                  ),
                                },
                              });
                            }
                          }}
                        >
                          <View style={styles.flowCardHeader}>
                            <Text style={styles.flowBadge}>{typeLabel}</Text>
                            <Text style={styles.flowStatus}>
                              {quizCompleted
                                ? t("completed")
                                : unlocked
                                  ? t("lessonReady")
                                  : t("lessonLocked")}
                            </Text>
                          </View>
                          <Text style={styles.flowTitle}>{card.title}</Text>
                          {description ? (
                            <Text style={styles.flowDescription}>
                              {description}
                            </Text>
                          ) : null}
                        </Pressable>,
                      );
                    }
                    if (card.type === "REFLECTION") {
                      const lesson = card.lessonId
                        ? lessonById.get(card.lessonId)
                        : undefined;
                      const completed = lesson
                        ? completedStagesFor(lesson).includes("reflection")
                        : false;
                      const reflectionUnlocked = Boolean(
                        lesson &&
                          (lesson.progress?.status === "COMPLETED" ||
                            isLessonStageUnlocked(
                              "reflection",
                              completedStagesFor(lesson),
                              lesson.hasQuiz,
                            )) &&
                          priorLessonCardsCompleted(cardIndex, lesson.id),
                      );
                      return wrapCard(
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{
                            disabled: !lesson || !reflectionUnlocked,
                          }}
                          disabled={!lesson || !reflectionUnlocked}
                          onLayout={(event) =>
                            onCardLayout(event.nativeEvent.layout.height)
                          }
                          style={[
                            styles.flowCard,
                            styles.flowCardReflection,
                            (!lesson || !reflectionUnlocked) &&
                              styles.stageCardLocked,
                            zigCardStyle,
                          ]}
                          onPress={() => {
                            if (lesson && reflectionUnlocked) {
                              router.push({
                                pathname: "/lesson/[slug]",
                                params: {
                                  slug: lessonUrlSlug(
                                    lesson.translation?.title,
                                    lesson.slug,
                                  ),
                                  stage: "reflection",
                                },
                              });
                            }
                          }}
                        >
                          <View style={styles.flowCardHeader}>
                            <Text style={styles.flowBadge}>{typeLabel}</Text>
                            <Text style={styles.flowStatus}>
                              {completed
                                ? t("completed")
                                : reflectionUnlocked
                                  ? t("lessonReady")
                                  : t("lessonLocked")}
                            </Text>
                          </View>
                          <Text style={styles.flowTitle}>{card.title}</Text>
                          {description ? (
                            <Text style={styles.flowDescription}>
                              {description}
                            </Text>
                          ) : null}
                        </Pressable>,
                      );
                    }
                    const lesson = card.lessonId
                      ? lessonById.get(card.lessonId)
                      : undefined;
                    const completed = lesson
                      ? completedStagesFor(lesson).includes("reading")
                      : false;
                    return wrapCard(
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !lesson }}
                        disabled={!lesson}
                        onLayout={(event) =>
                          onCardLayout(event.nativeEvent.layout.height)
                        }
                        style={[
                          styles.flowCard,
                          styles.flowCardBrainHack,
                          !lesson && styles.stageCardLocked,
                          zigCardStyle,
                        ]}
                        onPress={() => {
                          if (lesson) {
                            router.push({
                              pathname: "/lesson/[slug]",
                              params: {
                                slug: lessonUrlSlug(
                                  lesson.translation?.title,
                                  lesson.slug,
                                ),
                                stage: "reading",
                              },
                            });
                          }
                        }}
                      >
                        <View style={styles.flowCardHeader}>
                          <Text style={styles.flowBadge}>{typeLabel}</Text>
                          <Text style={styles.flowStatus}>
                            {completed
                              ? t("completed")
                              : t("lessonReady")}
                          </Text>
                        </View>
                        <Text style={styles.flowTitle}>{card.title}</Text>
                        {description ? (
                          <Text style={styles.flowDescription}>
                            {description}
                          </Text>
                        ) : null}
                      </Pressable>,
                    );
                  })}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.sectionTitle}>{t("lessons")}</Text>
                  {module.lessons.map((lesson, lessonIndex) => {
                    const completedStages = completedStagesFor(lesson);
                    const earlierLessonsCompleted = module.lessons
                      .slice(0, lessonIndex)
                      .every(
                        (earlier) =>
                          earlier.progress?.status === "COMPLETED",
                      );
                    const lessonTitle = lesson.translation?.title ?? lesson.slug;
                    const stages = getLessonStages(lesson.hasQuiz);
                return (
                  <View key={lesson.id} style={styles.lessonGroup}>
                    <View style={styles.groupHeading}>
                      <Text style={styles.groupNumberText}>{lesson.order}</Text>
                      <Text style={styles.groupTitle}>
                        {lessonTitle}
                      </Text>
                    </View>
                    {stages.map((stage, stageIndex) => {
                      const completed = completedStages.includes(stage);
                      const unlocked =
                        earlierLessonsCompleted &&
                        isLessonStageUnlocked(
                          stage,
                          completedStages,
                          lesson.hasQuiz,
                        );
                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ disabled: !unlocked }}
                          disabled={!unlocked}
                          key={stage}
                          style={[
                            styles.stageCard,
                            !unlocked && styles.stageCardLocked,
                          ]}
                          onPress={() => {
                            if (stage === "quiz") {
                              router.push({
                                pathname: "/quiz/[lessonId]",
                                params: {
                                  lessonId: lesson.id,
                                  lessonSlug: lessonUrlSlug(
                                    lesson.translation?.title,
                                    lesson.slug,
                                  ),
                                },
                              });
                              return;
                            }
                            router.push({
                              pathname: "/lesson/[slug]",
                              params: {
                                slug: lessonUrlSlug(
                                  lesson.translation?.title,
                                  lesson.slug,
                                ),
                                stage,
                              },
                            });
                          }}
                        >
                          <ModuleThumbnail
                            order={module.order * 4 + lesson.order}
                            width={52}
                            height={52}
                            borderRadius={12}
                          />
                          <View style={styles.stageCopy}>
                            <Text style={styles.stageTitle}>
                              {stageLabel(stage, t)}
                            </Text>
                            <Text style={styles.stageStatus}>
                              {completed
                                ? t("completed")
                                : unlocked
                                  ? t("lessonReady")
                                  : t("lessonLocked")}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.stageNumber,
                              completed && styles.stageNumberCompleted,
                              !unlocked && styles.stageNumberLocked,
                            ]}
                          >
                            <Text style={styles.stageNumberText}>
                              {completed
                                ? "✓"
                                : unlocked
                                  ? stageIndex + 1
                                  : "•"}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>
      {module && !isWebLarge && (
        <Animated.View
          pointerEvents={stickyHeaderVisible ? "none" : "auto"}
          style={[
            styles.floatingBackButton,
            {
              top: insets.top + FLOATING_BACK_BUTTON_TOP,
              opacity: floatingBackOpacity,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("back")}
            onPress={goBack}
            style={styles.heroBackButton}
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>
        </Animated.View>
      )}
      {module && (
        <PageStickyHeader
          scrollY={scrollY}
          title={title}
          subtitle={t("moduleNumber", { order: module.order })}
          onBack={goBack}
          backLabel={t("back")}
          titleStartSize={20}
          titleCompactSize={16}
          titleScrollRange={[STICKY_THRESHOLD, STICKY_THRESHOLD + 64]}
          opacity={isWebLarge ? 1 : stickyHeaderOpacity}
          visible={isWebLarge || stickyHeaderVisible}
        />
      )}
      {actionLesson && (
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
            style={styles.primaryButton}
            onPress={() => {
              if (actionStage === "quiz") {
                router.push({
                  pathname: "/quiz/[lessonId]",
                  params: {
                    lessonId: actionLesson.id,
                    lessonSlug: lessonUrlSlug(
                      actionLesson.translation?.title,
                      actionLesson.slug,
                    ),
                  },
                });
              } else {
                router.push({
                  pathname: "/lesson/[slug]",
                  params: {
                    slug: lessonUrlSlug(
                      actionLesson.translation?.title,
                      actionLesson.slug,
                    ),
                    stage: actionStage,
                  },
                });
              }
            }}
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
  content: { paddingBottom: 28 },
  loading: { marginTop: 40 },
  error: { color: colors.terracotta },
  fallback: { color: colors.terracotta, marginBottom: 12 },
  hero: { position: "relative", justifyContent: "flex-end" },
  heroScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(16, 35, 27, 0.4)",
  },
  floatingBackButton: {
    position: "absolute",
    left: 18,
    zIndex: 4,
    elevation: 4,
  },
  heroBackButton: {
    width: FLOATING_BACK_BUTTON_SIZE,
    height: FLOATING_BACK_BUTTON_SIZE,
    borderRadius: FLOATING_BACK_BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16, 35, 27, 0.48)",
  },
  backIcon: {
    color: colors.parchmentCard,
    fontSize: 38,
    lineHeight: 42,
    marginTop: -4,
  },
  heroTitle: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingBottom: 48,
  },
  heroEyebrow: {
    color: colors.parchmentCard,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroTitleText: {
    color: colors.parchmentCard,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "800",
    marginTop: 8,
  },
  moduleBody: {
    marginTop: -MODULE_BODY_OVERLAP,
    paddingTop: MODULE_BODY_PADDING_TOP,
    paddingBottom: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.supportingNeutral,
  },
  moduleBodyWeb: {
    marginTop: 0,
    paddingTop: 20,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  description: { color: colors.inkMuted, lineHeight: 23, marginBottom: 8 },
  objectives: {
    marginTop: 20,
    gap: 8,
  },
  objectivesTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 2,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 24,
    marginBottom: 10,
  },
  objective: { color: colors.inkMuted, lineHeight: 22 },
  lessonGroup: {
    marginBottom: 22,
    gap: 9,
  },
  groupHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 2,
  },
  groupNumberText: {
    color: colors.terracotta,
    fontSize: 18,
    fontWeight: "800",
  },
  groupTitle: {
    color: colors.ink,
    fontWeight: "800",
    fontSize: 18,
    flexShrink: 1,
  },
  flowList: { width: "100%" },
  flowItem: { position: "relative" },
  flowItemZig: { marginBottom: ZIG_GAP },
  zigConnector: { position: "absolute", left: 0 },
  flowCard: {
    backgroundColor: colors.parchmentCard,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 8,
  },
  flowCardLesson: { borderLeftWidth: 4, borderLeftColor: colors.forest },
  flowCardReflection: { borderLeftWidth: 4, borderLeftColor: colors.logoPurple },
  flowCardBrainHack: { borderLeftWidth: 4, borderLeftColor: colors.antiqueGold },
  flowCardQuiz: { borderLeftWidth: 4, borderLeftColor: colors.forestLight },
  flowCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  flowBadge: {
    color: colors.forest,
    backgroundColor: colors.forestMuted,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: "800",
    overflow: "hidden",
  },
  flowStatus: {
    color: colors.inkMuted,
    fontSize: 11,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  flowTitle: { color: colors.ink, fontSize: 16, fontWeight: "800", lineHeight: 22 },
  flowDescription: { color: colors.inkMuted, fontSize: 13, lineHeight: 20 },
  flowBody: { color: colors.ink, fontSize: 15, lineHeight: 24, marginTop: 2 },
  stageCard: {
    backgroundColor: colors.parchmentCard,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    borderRadius: 15,
    padding: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stageCardLocked: { opacity: 0.58 },
  stageCopy: { flex: 1 },
  stageTitle: { color: colors.ink, fontWeight: "700" },
  stageStatus: { color: colors.inkMuted, fontSize: 12, marginTop: 4 },
  stageNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.parchmentSubtle,
  },
  stageNumberCompleted: { backgroundColor: colors.forestMuted },
  stageNumberLocked: { backgroundColor: colors.parchmentSubtle },
  stageNumberText: { color: colors.forest, fontWeight: "800" },
  footer: {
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
