import { useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { ApiError, apiRequest, queueReflection } from "../services/api";

type Reflection = {
  reflectionDate: string;
  mood: number | null;
  proudOf: string | null;
  challenges: string | null;
  tomorrowIntention: string | null;
};

function todayDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function ReflectionScreen() {
  const { t } = useTranslation();
  const [mood, setMood] = useState<number | null>(null);
  const [proudOf, setProudOf] = useState("");
  const [challenges, setChallenges] = useState("");
  const [tomorrowIntention, setTomorrowIntention] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [queued, setQueued] = useState(false);

  useEffect(() => {
    apiRequest<Reflection[]>("/api/v1/reflections")
      .then((items) => {
        const existing = items.find((item) => item.reflectionDate.slice(0, 10) === todayDate());
        if (!existing) return;
        setMood(existing.mood);
        setProudOf(existing.proudOf ?? "");
        setChallenges(existing.challenges ?? "");
        setTomorrowIntention(existing.tomorrowIntention ?? "");
      })
      .catch((requestError) => setError(requestError instanceof ApiError && requestError.status === 401
        ? "Sign in to save your reflection."
        : requestError instanceof Error ? requestError.message : t("errorGeneric")))
      .finally(() => setLoading(false));
  }, [t]);

  const save = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    setQueued(false);
    const payload = {
      reflectionDate: todayDate(),
      mood,
      proudOf: proudOf.trim() || null,
      challenges: challenges.trim() || null,
      tomorrowIntention: tomorrowIntention.trim() || null,
    };
    try {
      await apiRequest("/api/v1/reflections", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSaved(true);
    } catch (requestError) {
      if (!(requestError instanceof ApiError)) {
        try {
          await queueReflection(payload);
          setQueued(true);
          setSaved(true);
        } catch {
          setError(t("errorGeneric"));
        }
      } else {
        setError(requestError.message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ {t("home")}</Text></Pressable>
        <Text style={styles.eyebrow}>PRIVATE · የግል</Text>
        <Text style={styles.title}>{t("reflection")}</Text>
        <SabaeanDivider />
        <Text style={styles.note}>A gentle learning check-in, not a diagnosis. Your responses are private to your account.</Text>
        {loading && <ActivityIndicator color={colors.forest} />}
        <Text style={styles.label}>How are you feeling today?</Text>
        <View style={styles.moods}>
          {[1, 2, 3, 4, 5].map((value) => (
            <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: mood === value }} style={[styles.mood, mood === value && styles.moodSelected]} onPress={() => setMood(value)}>
              <Text style={[styles.moodText, mood === value && styles.moodTextSelected]}>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Field label={t("proudOf")} value={proudOf} onChangeText={setProudOf} />
        <Field label={t("challenges")} value={challenges} onChangeText={setChallenges} />
        <Field label={t("tomorrowIntention")} value={tomorrowIntention} onChangeText={setTomorrowIntention} />
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {saved && <Text style={styles.success}>Reflection saved.</Text>}
        <Pressable disabled={saving || loading} style={styles.button} onPress={() => void save()}>
          <Text style={styles.buttonText}>{saving ? t("loading") : t("saveReflection")}</Text>
        </Pressable>
        {error?.includes("Sign in") && <Pressable onPress={() => router.push("/account")}><Text style={styles.signIn}>Sign in</Text></Pressable>}
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChangeText }: { label: string; value: string; onChangeText: (value: string) => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} multiline style={styles.input} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 38 },
  back: { color: colors.forest, fontWeight: "800", paddingBottom: 20 },
  eyebrow: { color: colors.terracotta, fontWeight: "800", fontSize: 12 },
  title: { color: colors.forest, fontSize: 28, fontWeight: "800", marginTop: 6 },
  note: { color: colors.inkMuted, lineHeight: 22, marginTop: 10, marginBottom: 22 },
  label: { color: colors.ink, fontWeight: "700", marginBottom: 8 },
  moods: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  mood: { width: 48, height: 48, borderRadius: 17, backgroundColor: colors.parchmentCard, borderWidth: 1, borderColor: colors.parchmentBorder, alignItems: "center", justifyContent: "center" },
  moodSelected: { backgroundColor: colors.forest, borderColor: colors.forest },
  moodText: { color: colors.forest, fontWeight: "800" },
  moodTextSelected: { color: "white" },
  field: { marginBottom: 16 },
  input: { minHeight: 86, borderRadius: 16, backgroundColor: colors.parchmentCard, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 12, color: colors.ink, textAlignVertical: "top" },
  error: { color: colors.terracotta, marginBottom: 12 },
  success: { color: colors.forest, fontWeight: "700", marginBottom: 12 },
  button: { height: 54, borderRadius: 15, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  buttonText: { color: colors.parchmentCard, fontWeight: "800", fontSize: 16 },
  signIn: { color: colors.forest, textAlign: "center", padding: 12, fontWeight: "700" },
});
