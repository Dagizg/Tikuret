import { useEffect, useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { ApiError, apiRequest } from "../../services/api";

type QuizQuestion = { id: string; order: number; translation: { questionText: string; explanation: string | null } | null };
type Quiz = { id: string; title: string; questions: QuizQuestion[] };
type Attempt = { id: string };
type QuizResult = { score: number; selfAssessed: boolean };
type AnswerChoice = "understood" | "review";

export default function QuizScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const { t, i18n } = useTranslation();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerChoice>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!lessonId) return;
    let active = true;
    apiRequest<Quiz>(`/api/v1/lessons/${lessonId}/quiz?locale=${i18n.language}`)
      .then(setQuiz)
      .catch((requestError) => {
        if (active) setError(requestError instanceof ApiError && requestError.status === 404 ? "No knowledge check is available for this lesson." : t("errorGeneric"));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [lessonId, i18n.language, t]);

  const begin = async () => {
    if (!quiz) return;
    setError(null);
    try {
      const newAttempt = await apiRequest<Attempt>(`/api/v1/quizzes/${quiz.id}/attempts`, { method: "POST" });
      setAttempt(newAttempt);
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setError("Sign in to save your self-check.");
      } else {
        setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      }
    }
  };

  const submit = async () => {
    if (!quiz || !attempt || Object.keys(answers).length !== quiz.questions.length) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/quiz-attempts/${attempt.id}/answers`, {
        method: "POST",
        body: JSON.stringify({
          answers: Object.entries(answers).map(([questionId, selfAssessment]) => ({ questionId, selfAssessment })),
        }),
      });
      const submitted = await apiRequest<QuizResult>(`/api/v1/quiz-attempts/${attempt.id}/submit`, { method: "POST" });
      setResult(submitted);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ {t("readLesson")}</Text></Pressable>
        <Text style={styles.eyebrow}>TIKURET · ትኩረት</Text>
        <Text style={styles.title}>{t("quiz")}</Text>
        <SabaeanDivider />
        {loading && <ActivityIndicator color={colors.forest} style={styles.loading} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {result && (
          <View style={styles.result}>
            <Text style={styles.resultTitle}>{t("quizResult")}</Text>
            <Text style={styles.score}>{result.score}%</Text>
            <Text style={styles.note}>This is a private learning self-check, not an assessment of ability or health.</Text>
          </View>
        )}
        {quiz && !result && !attempt && (
          <View style={styles.card}>
            <Text style={styles.copy}>Mark whether you feel you understood each idea. You can always review the lesson later.</Text>
            <Pressable style={styles.primary} onPress={() => void begin()}><Text style={styles.primaryText}>{t("beginCheck")}</Text></Pressable>
          </View>
        )}
        {quiz && attempt && !result && (
          <>
            {quiz.questions.map((question) => (
              <View key={question.id} style={styles.card}>
                <Text style={styles.question}>{question.translation?.questionText ?? "Question unavailable in this language."}</Text>
                {(["understood", "review"] as const).map((choice) => (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: answers[question.id] === choice }}
                    key={choice}
                    style={[styles.choice, answers[question.id] === choice && styles.choiceSelected]}
                    onPress={() => setAnswers((current) => ({ ...current, [question.id]: choice }))}
                  >
                    <Text style={styles.choiceText}>{choice === "understood" ? t("understoodAnswer") : t("reviewAnswer")}</Text>
                  </Pressable>
                ))}
              </View>
            ))}
            <Pressable
              disabled={submitting || Object.keys(answers).length !== quiz.questions.length}
              style={[styles.primary, Object.keys(answers).length !== quiz.questions.length && styles.disabled]}
              onPress={() => void submit()}
            >
              <Text style={styles.primaryText}>{submitting ? t("loading") : t("completeQuiz")}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 40 },
  back: { color: colors.forest, fontWeight: "800", paddingBottom: 24 },
  eyebrow: { color: colors.terracotta, fontWeight: "800", fontSize: 12 },
  title: { color: colors.forest, fontSize: 28, fontWeight: "800", marginTop: 6, marginBottom: 18 },
  loading: { marginTop: 36 },
  error: { color: colors.terracotta, marginBottom: 16 },
  card: { backgroundColor: colors.parchmentCard, borderWidth: 1, borderColor: colors.parchmentBorder, borderRadius: 22, padding: 18, marginBottom: 12 },
  copy: { color: colors.inkMuted, lineHeight: 23 },
  question: { color: colors.ink, fontWeight: "700", fontSize: 17, lineHeight: 25, marginBottom: 12 },
  choice: { minHeight: 46, justifyContent: "center", borderWidth: 1, borderColor: colors.parchmentBorder, borderRadius: 14, paddingHorizontal: 12, marginTop: 8, backgroundColor: colors.parchment },
  choiceSelected: { borderColor: colors.forest, backgroundColor: colors.forestMuted },
  choiceText: { color: colors.ink },
  primary: { height: 54, borderRadius: 15, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", marginTop: 12 },
  primaryText: { color: colors.parchmentCard, fontWeight: "800", fontSize: 16 },
  disabled: { opacity: 0.5 },
  result: { backgroundColor: colors.parchmentCard, borderRadius: 22, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 22, alignItems: "center" },
  resultTitle: { color: colors.forest, fontSize: 18, fontWeight: "800" },
  score: { color: colors.antiqueGold, fontSize: 42, fontWeight: "900", marginVertical: 12 },
  note: { color: colors.inkMuted, textAlign: "center", lineHeight: 22 },
});
