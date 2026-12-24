import { useCallback, useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { moduleUrlSlug } from "@tikuret/contracts";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { OfflineBanner } from "../../components/OfflineBanner";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../../services/api";

type Translation = { locale: string; title?: string; questionText?: string; label?: string; description?: string | null };
type Question = {
  id: string;
  questionKey: string;
  questionType: string;
  order: number;
  canSkip: boolean;
  translation: Translation | null;
  options: Array<{ id: string; optionKey: string; order: number; translation: Translation | null }>;
};
type Section = {
  id: string;
  key: string;
  title: string;
  description: string | null;
  order: number;
  questions: Question[];
};
type Assessment = {
  id: string;
  title: string;
  description: string;
  version: number;
  sections: Section[];
};
type Attempt = { id: string; status: string };
type Consent = { id: string; consentType: string; granted: boolean; withdrawnAt: string | null };
type Dimension = {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  percentage: number;
  band: string;
  summary: string;
};
type Results = {
  attemptId: string;
  assessmentTitle: string;
  completedAt: string | null;
  dimensions: Dimension[];
  functionalImpact: Array<{ domain: string; impactLevel: number; description: string | null }>;
  context: Record<string, { optionKey: string | null; label: string | null; skipped: boolean }>;
  strengths: string[];
  goals: Array<{ key: string; name: string }>;
  recommendations: Array<{
    reason: string;
    module: { id: string; slug: string; title: string };
  }>;
  guidance: { title: string; body: string; professional: string; urgent: string };
  disclaimer: string;
};

const documentVersion = "assessment-v1";

function flattenQuestions(assessment: Assessment) {
  return assessment.sections
    .slice()
    .sort((left, right) => left.order - right.order)
    .flatMap((section) => section.questions.map((question) => ({ ...question, sectionKey: section.key })));
}

export default function AssessmentScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const locale = i18n.language === "en" ? "en" : "am";
  const [phase, setPhase] = useState<"loading" | "intro" | "questions" | "results" | "guardian" | "unavailable">("loading");
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [consented, setConsented] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianStatus, setGuardianStatus] = useState<string | null>(null);

  const questions = useMemo(() => assessment ? flattenQuestions(assessment) : [], [assessment]);
  const current = questions[currentIndex];

  const load = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const list = await apiRequest<Array<{ id: string }>>(`/api/v1/assessments?locale=${locale}`);
      if (list.length === 0) {
        setPhase("unavailable");
        return;
      }
      const [detail, consents] = await Promise.all([
        apiRequest<Assessment>(`/api/v1/assessments/${list[0].id}?locale=${locale}`),
        apiRequest<Consent[]>("/api/v1/consents").catch((requestError: unknown) => {
          if (requestError instanceof ApiError && requestError.status === 401) return [];
          throw requestError;
        }),
      ]);
      setAssessment(detail);
      const hasConsent = consents.some((consent) => consent.consentType === "sensitive_assessment" && consent.granted && !consent.withdrawnAt);
      setConsented(hasConsent);
      setConsentChecked(hasConsent);
      setPhase("intro");
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setError("Sign in to use the self-reflection.");
      } else {
        setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      }
      setPhase("unavailable");
    }
  }, [locale, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const begin = async () => {
    if (!assessment || busy) return;
    setBusy(true);
    setError(null);
    setGuardianStatus(null);
    try {
      if (!consented) {
        await apiRequest("/api/v1/consents", {
          method: "POST",
          body: JSON.stringify({
            consentType: "sensitive_assessment",
            documentVersion,
            granted: true,
          }),
        });
        setConsented(true);
        setConsentChecked(true);
      }
      const created = await apiRequest<Attempt>(`/api/v1/assessments/${assessment.id}/attempts`, { method: "POST" });
      setAttempt(created);
      setAnswers({});
      setCurrentIndex(0);
      setPhase("questions");
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.code === "GUARDIAN_CONSENT_REQUIRED") {
        setPhase("guardian");
        setError(null);
      } else if (requestError instanceof ApiError && requestError.status === 401) {
        setError("Sign in to use the self-reflection.");
      } else {
        setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleConsent = () => {
    if (consented) return;
    setConsentChecked(true);
    void begin();
  };

  const requestGuardianConsent = async () => {
    setBusy(true);
    setError(null);
    setGuardianStatus(null);
    try {
      await apiRequest("/api/v1/consents", {
        method: "POST",
        body: JSON.stringify({
          consentType: "guardian_assessment",
          documentVersion,
          granted: true,
          metadata: { guardianEmail: guardianEmail.trim().toLowerCase() },
        }),
      });
      setGuardianStatus("A verification email was sent to your guardian. Ask them to enter the code before continuing.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const saveAnswer = async (question: Question, optionKey: string) => {
    if (!attempt) return;
    setAnswers((currentAnswers) => ({ ...currentAnswers, [question.id]: optionKey }));
  };

  const goNext = async () => {
    if (!attempt || !current) return;
    const optionKey = answers[current.id];
    if (!optionKey && !current.canSkip) {
      setError("Choose an answer before continuing.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/assessment-attempts/${attempt.id}/responses`, {
        method: "POST",
        body: JSON.stringify({
          responses: optionKey
            ? [{ questionId: current.id, optionKey }]
            : [{ questionId: current.id, skipped: true }],
        }),
      });
      if (currentIndex >= questions.length - 1) {
        await complete();
      } else {
        setCurrentIndex((index) => index + 1);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const goBack = async () => {
    if (current && answers[current.id] && attempt) {
      const optionKey = answers[current.id];
      await apiRequest(`/api/v1/assessment-attempts/${attempt.id}/responses`, {
        method: "POST",
        body: JSON.stringify({ responses: [{ questionId: current.id, optionKey }] }),
      }).catch(() => undefined);
    }
    if (currentIndex === 0) {
      setPhase("intro");
      setAttempt(null);
    } else {
      setCurrentIndex((index) => index - 1);
    }
  };

  const complete = async () => {
    if (!attempt) return;
    const missing = questions.find((question) => !question.canSkip && !answers[question.id]);
    if (missing) {
      setError("Answer every required question before finishing.");
      setCurrentIndex(questions.indexOf(missing));
      return;
    }
    const result = await apiRequest<Results>(`/api/v1/assessment-attempts/${attempt.id}/complete?locale=${locale}`, {
      method: "POST",
    });
    setResults(result);
    setPhase("results");
  };

  const finish = async () => {
    if (!attempt) return;
    setBusy(true);
    setError(null);
    try {
      await complete();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const progress = questions.length === 0 ? 0 : Math.round(((currentIndex + 1) / questions.length) * 100);
  const answeredCount = Object.keys(answers).length;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        <OfflineBanner />
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {error?.includes("Sign in") && (
          <Pressable style={styles.primary} onPress={() => router.push("/account")}>
            <Text style={styles.primaryText}>{t("signIn")}</Text>
          </Pressable>
        )}

        {phase === "loading" && <ActivityIndicator color={colors.forest} style={styles.loader} />}

        {phase === "unavailable" && !error?.includes("Sign in") && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>The self-reflection is not available yet</Text>
            <Text style={styles.copy}>Please try again later. Learning content remains available offline.</Text>
            <Pressable style={styles.secondary} onPress={() => void load()}><Text style={styles.secondaryText}>{t("tryAgain")}</Text></Pressable>
          </View>
        )}

        {phase === "intro" && assessment && (
          <>
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>Educational self-reflection, not a diagnosis</Text>
              <Text style={styles.copy}>
                This custom questionnaire asks about attention, activity, emotional regulation, and daily impact over the past six months.
                It cannot diagnose ADHD. Only a qualified healthcare professional can assess and diagnose ADHD.
              </Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Before you begin</Text>
              <Bullet text="Your answers are private to your account and are not used for advertising." />
              <Bullet text="You may skip optional context questions and stop at any time." />
              <Bullet text="Results describe self-reported experiences. They do not assign a subtype or severity label." />
              <Bullet text="Attention difficulties can have many causes, including sleep, stress, health, or environment." />
              <Bullet text="If you are under 18, a guardian verification step is required before starting." />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consentChecked, disabled: busy }}
                disabled={busy}
                style={[styles.consentRow, consentChecked && styles.consentRowChecked]}
                onPress={toggleConsent}
              >
                <View style={[styles.checkbox, consentChecked && styles.checkboxChecked]}><Text style={styles.checkboxText}>{consentChecked ? "✓" : ""}</Text></View>
                <Text style={styles.consentText}>
                  I understand this is an educational reflection, not a clinical assessment, and I consent to answer sensitive questions.
                </Text>
              </Pressable>
              <Pressable
                disabled={busy || !consentChecked}
                style={[styles.primary, (!consentChecked || busy) && styles.disabled]}
                onPress={() => void begin()}
              >
                <Text style={styles.primaryText}>{busy ? t("loading") : consentChecked ? "Begin reflection" : "Check the box to begin"}</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => router.push("/privacy")}><Text style={styles.link}>Read the privacy notice</Text></Pressable>
          </>
        )}

        {phase === "guardian" && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Guardian verification</Text>
            <Text style={styles.copy}>
              Because your profile indicates that you may be under 18, a parent or guardian must verify their consent.
              Enter their email address. We will send them a code to confirm.
            </Text>
            <Text style={styles.label}>Guardian email</Text>
            <TextInput
              value={guardianEmail}
              onChangeText={setGuardianEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="guardian@example.com"
              style={styles.input}
            />
            <Pressable disabled={busy} style={styles.primary} onPress={() => void requestGuardianConsent()}>
              <Text style={styles.primaryText}>{busy ? t("loading") : "Send guardian verification"}</Text>
            </Pressable>
            {guardianStatus && <Text style={styles.success}>{guardianStatus}</Text>}
            <Pressable style={styles.secondary} onPress={() => router.push("/guardian-consent")}>
              <Text style={styles.secondaryText}>I have a guardian code</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={() => { setPhase("intro"); setError(null); }}>
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
          </View>
        )}

        {phase === "questions" && current && (
          <>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>Question {currentIndex + 1} of {questions.length}</Text>
              <Text style={styles.progressLabel}>{progress}%</Text>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${progress}%` }]} /></View>
            <Text style={styles.sectionName}>{assessment?.sections.find((section) => section.key === current.sectionKey)?.title}</Text>
            <View style={styles.questionCard}>
              <Text style={styles.question}>{current.translation?.questionText ?? "Question unavailable in this language."}</Text>
              {current.options.map((option) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: answers[current.id] === option.optionKey }}
                  key={option.id}
                  style={[styles.option, answers[current.id] === option.optionKey && styles.optionSelected]}
                  onPress={() => void saveAnswer(current, option.optionKey)}
                >
                  <Text style={[styles.optionText, answers[current.id] === option.optionKey && styles.optionTextSelected]}>
                    {option.translation?.label ?? option.optionKey}
                  </Text>
                </Pressable>
              ))}
              {current.canSkip && (
                <Pressable
                  accessibilityRole="button"
                  style={[styles.option, answers[current.id] === "__skip__" && styles.optionSelected]}
                  onPress={() => setAnswers((currentAnswers) => {
                    const next = { ...currentAnswers };
                    delete next[current.id];
                    return next;
                  })}
                >
                  <Text style={styles.optionText}>Skip this optional question</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.navRow}>
              <Pressable style={styles.secondarySmall} onPress={() => void goBack()}><Text style={styles.secondaryText}>Back</Text></Pressable>
              {currentIndex === questions.length - 1 ? (
                <Pressable disabled={busy} style={[styles.primarySmall, busy && styles.disabled]} onPress={() => void finish()}>
                  <Text style={styles.primaryText}>{busy ? t("loading") : "Finish and see results"}</Text>
                </Pressable>
              ) : (
                <Pressable disabled={busy} style={[styles.primarySmall, busy && styles.disabled]} onPress={() => void goNext()}>
                  <Text style={styles.primaryText}>{busy ? t("loading") : "Next"}</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.answered}>{answeredCount} answered · You can review before finishing.</Text>
          </>
        )}

        {phase === "results" && results && (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroEyebrow}>YOUR REFLECTION</Text>
              <Text style={styles.heroTitle}>Your responses are a starting point, not a label.</Text>
              <Text style={styles.heroCopy}>{results.disclaimer}</Text>
            </View>
            {results.dimensions.map((dimension) => (
              <View key={dimension.key} style={styles.resultCard}>
                <View style={styles.resultHead}>
                  <Text style={styles.resultTitle}>{dimension.label}</Text>
                  <Text style={styles.resultScore}>{dimension.score}/{dimension.maxScore}</Text>
                </View>
                <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, dimension.percentage)}%` }]} /></View>
                <Text style={styles.copy}>{dimension.summary}</Text>
              </View>
            ))}
            {results.functionalImpact.length > 0 && (
              <View style={styles.resultCard}>
                <Text style={styles.resultTitle}>Daily impact</Text>
                {results.functionalImpact.map((impact) => (
                  <View key={impact.domain} style={styles.impactRow}>
                    <Text style={styles.impactDomain}>{impact.domain.replaceAll("_", " ")}</Text>
                    <Text style={styles.impactLevel}>{impact.impactLevel}/4</Text>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>Strengths</Text>
              {results.strengths.map((strength) => <Bullet key={strength} text={strength} />)}
            </View>
            {results.goals.length > 0 && (
              <View style={styles.resultCard}>
                <Text style={styles.resultTitle}>Your priorities</Text>
                {results.goals.map((goal) => <Bullet key={goal.key} text={goal.name} />)}
              </View>
            )}
            <Text style={styles.sectionTitle}>Suggested next steps</Text>
            {results.recommendations.length > 0 ? results.recommendations.map((recommendation) => (
              <Pressable
                key={recommendation.module.id}
                style={styles.recommendation}
                onPress={() =>
                  router.push({
                    pathname: "/module/[slug]",
                    params: {
                      slug: moduleUrlSlug(
                        recommendation.module.title,
                        recommendation.module.slug,
                      ),
                    },
                  })
                }
              >
                <Text style={styles.recommendationTitle}>{recommendation.module.title}</Text>
                <Text style={styles.copy}>{recommendation.reason}</Text>
              </Pressable>
            )) : (
              <View style={styles.resultCard}><Text style={styles.copy}>Choose learning goals to receive module suggestions.</Text></View>
            )}
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>{results.guidance.title}</Text>
              <Text style={styles.copy}>{results.guidance.body}</Text>
              <Text style={styles.copy}>{results.guidance.professional}</Text>
              <Text style={styles.urgent}>{results.guidance.urgent}</Text>
            </View>
            <Pressable style={styles.primary} onPress={() => router.replace("/(tabs)")}><Text style={styles.primaryText}>{t("home")}</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => { setPhase("intro"); setAttempt(null); setResults(null); }}><Text style={styles.secondaryText}>Take the reflection again</Text></Pressable>
          </>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={assessment?.title ?? "Self-reflection"}
        onBack={() => router.back()}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 44 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  loader: { marginTop: 40 },
  error: { color: colors.terracotta, marginTop: 12, marginBottom: 12, lineHeight: 20 },
  card: { backgroundColor: colors.parchmentCard, borderRadius: 22, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18, marginBottom: 14 },
  cardTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", marginBottom: 8 },
  copy: { color: colors.inkMuted, lineHeight: 22, marginTop: 6 },
  notice: { backgroundColor: colors.forestMuted, borderRadius: 20, borderWidth: 1, borderColor: `${colors.forest}25`, padding: 17, marginBottom: 14 },
  noticeTitle: { color: colors.forest, fontWeight: "800", fontSize: 16, marginBottom: 5 },
  bulletRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  bulletDot: { color: colors.terracotta, fontWeight: "900" },
  bulletText: { flex: 1, color: colors.inkMuted, lineHeight: 21 },
  consentRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", borderWidth: 1, borderColor: colors.parchmentBorder, borderRadius: 14, padding: 12, marginTop: 14 },
  consentRowChecked: { borderColor: colors.forest, backgroundColor: colors.forestMuted },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1, borderColor: colors.forest, alignItems: "center", justifyContent: "center" },
  checkboxChecked: { backgroundColor: colors.forest },
  checkboxText: { color: "white", fontWeight: "900" },
  consentText: { flex: 1, color: colors.ink, lineHeight: 20, fontSize: 13 },
  primary: { backgroundColor: colors.forest, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 15 },
  primarySmall: { flex: 1, backgroundColor: colors.forest, height: 48, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  primaryText: { color: "white", fontWeight: "800", fontSize: 15 },
  secondary: { borderWidth: 1, borderColor: colors.forest, borderRadius: 14, height: 48, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondarySmall: { borderWidth: 1, borderColor: colors.forest, borderRadius: 13, height: 48, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  disabled: { opacity: 0.45 },
  link: { color: colors.forest, fontWeight: "800", textAlign: "center", padding: 10 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  input: { height: 50, borderRadius: 13, borderWidth: 1, borderColor: colors.parchmentBorder, backgroundColor: colors.parchment, paddingHorizontal: 12, color: colors.ink },
  success: { color: colors.forest, fontWeight: "700", lineHeight: 21, marginTop: 12 },
  progressHead: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  progressLabel: { color: colors.inkMuted, fontSize: 12, fontWeight: "700" },
  track: { height: 8, borderRadius: 5, backgroundColor: colors.parchmentSubtle, overflow: "hidden", marginTop: 8 },
  fill: { height: 8, borderRadius: 5, backgroundColor: colors.forest },
  sectionName: { color: colors.terracotta, fontSize: 12, fontWeight: "800", marginTop: 20, textTransform: "uppercase" },
  questionCard: { backgroundColor: colors.parchmentCard, borderRadius: 22, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18, marginTop: 8 },
  question: { color: colors.ink, fontSize: 19, lineHeight: 28, fontWeight: "800", marginBottom: 10 },
  option: { borderWidth: 1, borderColor: colors.parchmentBorder, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 13, marginTop: 9, backgroundColor: colors.parchment },
  optionSelected: { borderColor: colors.forest, backgroundColor: colors.forestMuted },
  optionText: { color: colors.ink, fontWeight: "600", lineHeight: 20 },
  optionTextSelected: { color: colors.forest, fontWeight: "800" },
  navRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  answered: { color: colors.inkMuted, textAlign: "center", marginTop: 12, fontSize: 12 },
  hero: { backgroundColor: colors.forest, borderRadius: 24, padding: 22, marginBottom: 14 },
  heroEyebrow: { color: colors.antiqueGold, fontWeight: "800", fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: "white", fontSize: 22, lineHeight: 29, fontWeight: "800", marginTop: 8 },
  heroCopy: { color: colors.parchmentCard, opacity: 0.85, lineHeight: 22, marginTop: 10 },
  resultCard: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 16, marginBottom: 11 },
  resultHead: { flexDirection: "row", justifyContent: "space-between", gap: 10, alignItems: "center" },
  resultTitle: { color: colors.ink, fontWeight: "800", fontSize: 16, flex: 1 },
  resultScore: { color: colors.forest, fontWeight: "800" },
  impactRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.parchmentBorder },
  impactDomain: { color: colors.ink, textTransform: "capitalize" },
  impactLevel: { color: colors.forest, fontWeight: "800" },
  sectionTitle: { color: colors.forest, fontSize: 19, fontWeight: "800", marginTop: 16, marginBottom: 9 },
  recommendation: { backgroundColor: colors.parchmentCard, borderRadius: 18, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 16, marginBottom: 9 },
  recommendationTitle: { color: colors.ink, fontWeight: "800" },
  urgent: { color: colors.terracotta, fontWeight: "700", lineHeight: 21, marginTop: 10 },
});
