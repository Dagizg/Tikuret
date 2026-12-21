import { useEffect, useMemo, useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { OfflineBanner } from "../../components/OfflineBanner";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import {
  ApiError,
  apiRequest,
  queueQuizAttempt,
} from "../../services/api";

type Option = {
  id: string;
  order: number;
  translation: { locale?: string; label?: string | null } | null;
  isCorrect?: boolean;
};
type Question = {
  id: string;
  order: number;
  questionType: "SELF_CHECK" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE";
  points: number;
  difficulty: string | null;
  translation: {
    locale?: string;
    questionText?: string | null;
    explanation?: string | null;
  } | null;
  contentLocale?: string | null;
  translationFallback?: boolean;
  options: Option[];
};
type QuizConfiguration = {
  feedback: "immediate" | "after_submission";
  showExplanations: boolean;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
};
type Quiz = {
  id: string;
  title: string;
  version: number;
  passingScore: number;
  maxAttempts: number | null;
  configuration: QuizConfiguration;
  questions: Question[];
};
type Answer = { selectedOptionIds?: string[]; selfAssessment?: "understood" | "review" };
type ImmediateFeedback = { isCorrect: boolean; pointsAwarded: number; explanation: string | null };
type ResultQuestion = Question & {
  options: Array<Option & { isCorrect: boolean }>;
  selectedOptionIds: string[];
  selfAssessment?: "understood" | "review";
  isCorrect: boolean;
  pointsAwarded: number;
  explanation?: string | null;
};
type QuizResult = {
  id: string;
  score: number;
  passingScore: number;
  passed: boolean;
  feedback: { showExplanations: boolean };
  questions: ResultQuestion[];
};

function isNetworkFailure(error: unknown) {
  return !(error instanceof ApiError);
}

export default function QuizScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attempt, setAttempt] = useState<{ id: string; offline: boolean } | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [feedbackByQuestion, setFeedbackByQuestion] = useState<Record<string, ImmediateFeedback>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!lessonId) return;
    let active = true;
    setLoading(true);
    apiRequest<Quiz>(`/api/v1/lessons/${lessonId}/quiz?locale=${i18n.language}`)
      .then((loaded) => {
        if (!active) return;
        setQuiz(loaded);
        setError(null);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError instanceof ApiError && requestError.status === 404
          ? t("quizUnavailable")
          : requestError instanceof Error ? requestError.message : t("errorGeneric"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lessonId, i18n.language, t]);

  const questions = quiz?.questions ?? [];
  const current = questions[currentIndex];
  const currentAnswer = current ? answers[current.id] : undefined;
  const currentFeedback = current ? feedbackByQuestion[current.id] : undefined;
  const progress = questions.length === 0 ? 0 : Math.round(((currentIndex + 1) / questions.length) * 100);

  const answeredCount = useMemo(
    () => questions.filter((question) => {
      const answer = answers[question.id];
      if (!answer) return false;
      if (question.questionType === "SELF_CHECK") return Boolean(answer.selfAssessment);
      return Boolean(answer.selectedOptionIds?.length);
    }).length,
    [answers, questions],
  );

  const begin = async () => {
    if (!quiz) return;
    setError(null);
    setBusy(true);
    try {
      const newAttempt = await apiRequest<{ id: string }>(`/api/v1/quizzes/${quiz.id}/attempts`, { method: "POST" });
      setAttempt({ id: newAttempt.id, offline: false });
      setAnswers({});
      setFeedbackByQuestion({});
      setCurrentIndex(0);
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setError(t("signInToQuiz"));
      } else if (requestError instanceof ApiError && requestError.code === "ATTEMPTS_EXHAUSTED") {
        setError(requestError.message);
      } else if (isNetworkFailure(requestError)) {
        setAttempt({ id: Crypto.randomUUID(), offline: true });
        setAnswers({});
        setFeedbackByQuestion({});
        setCurrentIndex(0);
        setError(null);
      } else {
        setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleOption = (question: Question, optionId: string) => {
    setError(null);
    setFeedbackByQuestion((currentFeedbackMap) => {
      const next = { ...currentFeedbackMap };
      delete next[question.id];
      return next;
    });
    setAnswers((currentAnswers) => {
      if (question.questionType === "MULTIPLE_CHOICE") {
        const existing = currentAnswers[question.id]?.selectedOptionIds ?? [];
        const nextSelected = existing.includes(optionId)
          ? existing.filter((value) => value !== optionId)
          : [...existing, optionId];
        return { ...currentAnswers, [question.id]: { selectedOptionIds: nextSelected } };
      }
      return { ...currentAnswers, [question.id]: { selectedOptionIds: [optionId] } };
    });
  };

  const setSelfAssessment = (question: Question, value: "understood" | "review") => {
    setError(null);
    setFeedbackByQuestion((currentFeedbackMap) => {
      const next = { ...currentFeedbackMap };
      delete next[question.id];
      return next;
    });
    setAnswers((currentAnswers) => ({ ...currentAnswers, [question.id]: { selfAssessment: value } }));
  };

  const currentHasAnswer = (question: Question) => {
    const answer = answers[question.id];
    if (!answer) return false;
    if (question.questionType === "SELF_CHECK") return Boolean(answer.selfAssessment);
    return Boolean(answer.selectedOptionIds?.length);
  };

  const saveCurrent = async () => {
    if (!quiz || !attempt || !current) return false;
    if (!currentHasAnswer(current)) {
      setError(t("chooseAnswer"));
      return false;
    }
    if (attempt.offline) return true;
    const answer = answers[current.id];
    try {
      const response = await apiRequest<{
        feedback: Array<ImmediateFeedback & { questionId: string }> | null;
      }>(`/api/v1/quiz-attempts/${attempt.id}/answers?locale=${i18n.language}`, {
        method: "POST",
        body: JSON.stringify({
          answers: [{
            questionId: current.id,
            ...(current.questionType === "SELF_CHECK"
              ? { selfAssessment: answer.selfAssessment }
              : { selectedOptionIds: answer.selectedOptionIds }),
          }],
        }),
      });
      const immediate = response.feedback?.find((item) => item.questionId === current.id);
      if (immediate) {
        setFeedbackByQuestion((currentFeedbackMap) => ({
          ...currentFeedbackMap,
          [current.id]: {
            isCorrect: immediate.isCorrect,
            pointsAwarded: immediate.pointsAwarded,
            explanation: immediate.explanation,
          },
        }));
      }
      return true;
    } catch (requestError) {
      if (isNetworkFailure(requestError)) {
        setAttempt({ ...attempt, offline: true });
        return true;
      }
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      return false;
    }
  };

  const submit = async () => {
    if (!lessonId || !quiz || !attempt) return;
    const missing = questions.find((question) => !currentHasAnswer(question));
    if (missing) {
      setError(t("answerEveryQuestion"));
      setCurrentIndex(questions.indexOf(missing));
      return;
    }
    setBusy(true);
    setError(null);
    const payload = questions.map((question) => ({
      questionId: question.id,
      ...(question.questionType === "SELF_CHECK"
        ? { selfAssessment: answers[question.id].selfAssessment }
        : { selectedOptionIds: answers[question.id].selectedOptionIds ?? [] }),
    }));
    try {
      if (!attempt.offline) {
        await apiRequest(`/api/v1/quiz-attempts/${attempt.id}/answers?locale=${i18n.language}`, {
          method: "POST",
          body: JSON.stringify({ answers: payload }),
        });
        const submitted = await apiRequest<QuizResult>(
          `/api/v1/quiz-attempts/${attempt.id}/submit?locale=${i18n.language}`,
          { method: "POST" },
        );
        setResult(submitted);
      } else {
        await queueQuizAttempt({ attemptId: attempt.id, quizId: quiz.id, answers: payload });
        setOfflineSaved(true);
      }
    } catch (requestError) {
      if (isNetworkFailure(requestError)) {
        await queueQuizAttempt({ attemptId: attempt.id, quizId: quiz.id, answers: payload });
        setOfflineSaved(true);
      } else {
        setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      }
    } finally {
      setBusy(false);
    }
  };

  const next = async () => {
    if (!current || !quiz || !attempt) return;
    const wantsImmediateFeedback = !attempt.offline && feedbackEnabledImmediately(quiz, current);
    if (currentFeedback || !wantsImmediateFeedback) {
      if (currentIndex >= questions.length - 1) {
        await submit();
      } else {
        setCurrentIndex((index) => index + 1);
      }
      return;
    }
    setBusy(true);
    const saved = await saveCurrent();
    setBusy(false);
    if (!saved) return;
    if (quiz.configuration.feedback === "immediate" && !attempt.offline) return;
    if (currentIndex >= questions.length - 1) {
      await submit();
    } else {
      setCurrentIndex((index) => index + 1);
    }
  };

  const back = () => {
    setError(null);
    if (currentIndex === 0) {
      setAttempt(null);
      setAnswers({});
      setFeedbackByQuestion({});
    } else {
      setCurrentIndex((index) => index - 1);
    }
  };

  const restart = () => {
    setAttempt(null);
    setResult(null);
    setOfflineSaved(false);
    setAnswers({});
    setFeedbackByQuestion({});
    setCurrentIndex(0);
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        <OfflineBanner />
        {loading && <ActivityIndicator color={colors.forest} style={styles.loading} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {error === t("signInToQuiz") && (
          <Pressable style={styles.primary} onPress={() => router.push("/account")}>
            <Text style={styles.primaryText}>{t("signIn")}</Text>
          </Pressable>
        )}

        {quiz && !attempt && !result && (
          <>
            <View style={styles.card}>
              <Text style={styles.copy}>
                {t("quizIntro", {
                  count: questions.length,
                  passing: quiz.passingScore,
                })}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.meta}>{t("questionsCount", { count: questions.length })}</Text>
                <Text style={styles.meta}>{t("passingScore", { score: quiz.passingScore })}</Text>
              </View>
              {quiz.configuration.feedback === "immediate" && (
                <Text style={styles.note}>{t("immediateFeedbackNote")}</Text>
              )}
            </View>
            <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void begin()}>
              <Text style={styles.primaryText}>{busy ? t("loading") : t("beginCheck")}</Text>
            </Pressable>
          </>
        )}

        {quiz && attempt && !result && !offlineSaved && current && (
          <>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>{t("questionOf", { current: currentIndex + 1, total: questions.length })}</Text>
              <Text style={styles.progressLabel}>{progress}%</Text>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${progress}%` }]} /></View>
            {attempt.offline && <Text style={styles.note}>{t("quizOfflineNote")}</Text>}

            <View style={styles.questionCard}>
              <View style={styles.questionHead}>
                <Text style={styles.badge}>{questionTypeLabel(current.questionType, t)}</Text>
                <Text style={styles.points}>{current.points} {current.points === 1 ? t("point") : t("points")}</Text>
              </View>
              <Text style={styles.question}>{current.translation?.questionText || t("questionUnavailable")}</Text>
              {current.questionType === "MULTIPLE_CHOICE" && (
                <Text style={styles.hint}>{t("selectAllThatApply")}</Text>
              )}

              {current.questionType === "SELF_CHECK" ? (
                (["understood", "review"] as const).map((choice) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: currentAnswer?.selfAssessment === choice }}
                    key={choice}
                    style={[styles.option, currentAnswer?.selfAssessment === choice && styles.optionSelected]}
                    onPress={() => setSelfAssessment(current, choice)}
                  >
                    <Text style={[styles.optionText, currentAnswer?.selfAssessment === choice && styles.optionTextSelected]}>
                      {choice === "understood" ? t("understoodAnswer") : t("reviewAnswer")}
                    </Text>
                  </Pressable>
                ))
              ) : (
                current.options.map((option) => {
                  const selected = currentAnswer?.selectedOptionIds?.includes(option.id) ?? false;
                  return (
                    <Pressable
                      accessibilityRole={current.questionType === "MULTIPLE_CHOICE" ? "checkbox" : "radio"}
                      accessibilityState={{ checked: selected }}
                      key={option.id}
                      style={[styles.option, selected && styles.optionSelected]}
                      onPress={() => toggleOption(current, option.id)}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.translation?.label ?? ""}</Text>
                    </Pressable>
                  );
                })
              )}

              {currentFeedback && (
                <View style={[styles.feedback, currentFeedback.isCorrect ? styles.feedbackCorrect : styles.feedbackIncorrect]}>
                  <Text style={styles.feedbackTitle}>
                    {currentFeedback.isCorrect ? t("answerCorrect") : t("answerIncorrect")}
                  </Text>
                  {quiz.configuration.showExplanations && currentFeedback.explanation && (
                    <Text style={styles.copy}>{currentFeedback.explanation}</Text>
                  )}
                </View>
              )}
            </View>

            <View style={styles.navRow}>
              <Pressable style={styles.secondarySmall} onPress={back}>
                <Text style={styles.secondaryText}>{t("back")}</Text>
              </Pressable>
              <Pressable disabled={busy} style={[styles.primarySmall, busy && styles.disabled]} onPress={() => void next()}>
                <Text style={styles.primaryText}>
                  {busy
                    ? t("loading")
                    : currentIndex === questions.length - 1
                      ? (attempt.offline ? t("saveForSync") : t("finish"))
                      : t("next")}
                </Text>
              </Pressable>
            </View>
            <Text style={styles.answered}>{t("answeredCount", { answered: answeredCount, total: questions.length })}</Text>
          </>
        )}

        {offlineSaved && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("savedOfflineTitle")}</Text>
            <Text style={styles.copy}>{t("savedOfflineBody")}</Text>
            <Pressable style={styles.primary} onPress={() => router.replace("/(tabs)")}>
              <Text style={styles.primaryText}>{t("home")}</Text>
            </Pressable>
          </View>
        )}

        {result && (
          <>
            <View style={[styles.resultHero, result.passed ? styles.resultPassed : styles.resultNotPassed]}>
              <Text style={styles.resultEyebrow}>{t("quizResult")}</Text>
              <Text style={styles.score}>{Math.round(result.score)}%</Text>
              <Text style={styles.resultStatus}>
                {result.passed
                  ? t("quizPassed", { score: result.passingScore })
                  : t("quizNotPassed", { score: result.passingScore })}
              </Text>
              <Text style={styles.resultNote}>{t("quizPrivacyNote")}</Text>
            </View>
            {result.questions.map((question) => {
              const correctLabels = question.options
                .filter((option) => option.isCorrect)
                .map((option) => option.translation?.label ?? "");
              const selectedLabels = question.options
                .filter((option) => question.selectedOptionIds.includes(option.id))
                .map((option) => option.translation?.label ?? "");
              return (
                <View key={question.id} style={styles.card}>
                  <View style={styles.questionHead}>
                    <Text style={styles.badge}>{questionTypeLabel(question.questionType, t)}</Text>
                    <Text style={[styles.points, question.isCorrect ? styles.pointsCorrect : styles.pointsIncorrect]}>
                      {question.isCorrect ? t("correctMark") : t("incorrectMark")} · {question.pointsAwarded}/{question.points}
                    </Text>
                  </View>
                  <Text style={styles.question}>{question.translation?.questionText || t("questionUnavailable")}</Text>
                  {question.questionType === "SELF_CHECK" ? (
                    <Text style={styles.copy}>
                      {question.selfAssessment === "understood" ? t("understoodAnswer") : t("reviewAnswer")}
                    </Text>
                  ) : (
                    <>
                      <Text style={styles.copy}>{t("yourAnswer")}: {selectedLabels.join(", ") || "—"}</Text>
                      {result.feedback.showExplanations && !question.isCorrect && (
                        <Text style={styles.copy}>{t("correctAnswer")}: {correctLabels.join(", ")}</Text>
                      )}
                    </>
                  )}
                  {result.feedback.showExplanations && question.explanation && (
                    <Text style={styles.explanation}>{question.explanation}</Text>
                  )}
                </View>
              );
            })}
            <Pressable
              style={styles.primary}
              onPress={() =>
                router.replace({
                  pathname: "/lesson/[id]",
                  params: { id: lessonId, stage: "reflection" },
                })
              }
            >
              <Text style={styles.primaryText}>{t("backToLesson")}</Text>
            </Pressable>
            {quiz && (quiz.maxAttempts === null || quiz.maxAttempts > 1) && (
              <Pressable style={styles.secondary} onPress={restart}>
                <Text style={styles.secondaryText}>{t("tryAgain")}</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={quiz?.title ?? t("quiz")}
        onBack={() => router.back()}
        backLabel={t("readLesson")}
      />
    </SafeAreaView>
  );
}

function feedbackEnabledImmediately(quiz: Quiz, question: Question) {
  return question.questionType !== "SELF_CHECK" && quiz.configuration.feedback === "immediate";
}

function questionTypeLabel(type: Question["questionType"], t: (key: string) => string) {
  switch (type) {
    case "MULTIPLE_CHOICE":
      return t("typeMultipleChoice");
    case "TRUE_FALSE":
      return t("typeTrueFalse");
    case "SELF_CHECK":
      return t("typeSelfCheck");
    default:
      return t("typeSingleChoice");
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingHorizontal: 20, paddingBottom: 44 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  loading: { marginTop: 40 },
  error: { color: colors.terracotta, marginTop: 12, marginBottom: 12, lineHeight: 20 },
  card: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 17, marginBottom: 13 },
  cardTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  copy: { color: colors.inkMuted, lineHeight: 22, marginTop: 6 },
  note: { color: colors.inkMuted, lineHeight: 20, fontSize: 12, marginTop: 10 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  meta: { backgroundColor: colors.forestMuted, color: colors.forest, fontWeight: "700", fontSize: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  primary: { backgroundColor: colors.forest, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 10 },
  primarySmall: { flex: 1, backgroundColor: colors.forest, height: 48, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  primaryText: { color: "white", fontWeight: "800", fontSize: 15 },
  secondary: { borderWidth: 1, borderColor: colors.forest, borderRadius: 14, height: 48, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondarySmall: { borderWidth: 1, borderColor: colors.forest, borderRadius: 13, height: 48, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  disabled: { opacity: 0.45 },
  progressHead: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  progressLabel: { color: colors.inkMuted, fontSize: 12, fontWeight: "700" },
  track: { height: 8, borderRadius: 5, backgroundColor: colors.parchmentSubtle, overflow: "hidden", marginTop: 8 },
  fill: { height: 8, borderRadius: 5, backgroundColor: colors.forest },
  questionCard: { backgroundColor: colors.parchmentCard, borderRadius: 22, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18, marginTop: 14 },
  questionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badge: { color: colors.terracotta, fontWeight: "800", fontSize: 11, letterSpacing: 0.5, textTransform: "uppercase" },
  points: { color: colors.inkMuted, fontSize: 11, fontWeight: "700" },
  pointsCorrect: { color: colors.forest },
  pointsIncorrect: { color: colors.terracotta },
  question: { color: colors.ink, fontSize: 19, lineHeight: 28, fontWeight: "800", marginTop: 8, marginBottom: 8 },
  hint: { color: colors.inkMuted, fontSize: 12, marginBottom: 4 },
  option: { borderWidth: 1, borderColor: colors.parchmentBorder, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 13, marginTop: 9, backgroundColor: colors.parchment },
  optionSelected: { borderColor: colors.forest, backgroundColor: colors.forestMuted },
  optionText: { color: colors.ink, fontWeight: "600", lineHeight: 20 },
  optionTextSelected: { color: colors.forest, fontWeight: "800" },
  feedback: { borderRadius: 14, padding: 13, marginTop: 13, borderWidth: 1 },
  feedbackCorrect: { backgroundColor: colors.forestMuted, borderColor: `${colors.forest}35` },
  feedbackIncorrect: { backgroundColor: "#F8E8E2", borderColor: "#E9C9BD" },
  feedbackTitle: { color: colors.ink, fontWeight: "800" },
  navRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  answered: { color: colors.inkMuted, textAlign: "center", marginTop: 12, fontSize: 12 },
  resultHero: { borderRadius: 24, padding: 22, marginBottom: 14 },
  resultPassed: { backgroundColor: colors.forest },
  resultNotPassed: { backgroundColor: "#7A3B2E" },
  resultEyebrow: { color: colors.antiqueGold, fontWeight: "800", fontSize: 11, letterSpacing: 1 },
  score: { color: "white", fontSize: 44, fontWeight: "900", marginTop: 4 },
  resultStatus: { color: "white", fontWeight: "700", marginTop: 4 },
  resultNote: { color: colors.parchmentCard, opacity: 0.85, lineHeight: 21, marginTop: 10 },
  explanation: { color: colors.forest, lineHeight: 22, marginTop: 10, fontWeight: "600" },
  yourAnswer: { color: colors.inkMuted },
});
