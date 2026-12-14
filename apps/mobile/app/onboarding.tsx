import { useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { ApiError, apiRequest } from "../services/api";

type Goal = { id: string; key: string; name: string; description: string | null };
type UserGoal = { goalId: string; priority: number };

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<Goal[]>("/api/v1/goals"),
      apiRequest<UserGoal[]>("/api/v1/users/me/goals"),
    ]).then(([available, current]) => {
      setGoals(available);
      setSelected(current.sort((a, b) => a.priority - b.priority).map((item) => item.goalId));
    }).catch((requestError) => {
      setError(requestError instanceof ApiError && requestError.status === 401
        ? "Sign in before saving learning goals."
        : requestError instanceof Error ? requestError.message : t("errorGeneric"));
    }).finally(() => setLoading(false));
  }, [t]);

  const toggleGoal = (id: string) => {
    setSelected((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : current.length < 3 ? [...current, id] : current);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiRequest("/api/v1/users/me/goals", {
        method: "PUT",
        body: JSON.stringify({ goals: selected.map((goalId, index) => ({ goalId, priority: index + 1 })) }),
      });
      await apiRequest("/api/v1/onboarding/complete", { method: "POST" });
      router.replace("/(tabs)");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>ትኩረት · TIKURET</Text>
        <View style={styles.progress}><View style={styles.progressFill} /></View>
        <Text style={styles.eyebrow}>PERSONAL GOALS · ግቦች</Text>
        <Text style={styles.title}>What would you like to grow?</Text>
        <Text style={styles.subtitle}>Choose up to three priorities. You can change them later.</Text>
        <SabaeanDivider />
        {loading && <ActivityIndicator color={colors.forest} />}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <View style={styles.goalsCard}>
          <View style={styles.goals}>
            {goals.map((goal) => {
              const active = selected.includes(goal.id);
              return (
                <Pressable key={goal.id} accessibilityRole="checkbox" accessibilityState={{ checked: active }} style={[styles.goal, active && styles.goalSelected]} onPress={() => toggleGoal(goal.id)}>
                  <Text style={[styles.goalText, active && styles.goalTextSelected]}>{goal.name}</Text>
                  {goal.description && <Text style={[styles.goalDescription, active && styles.goalTextSelected]}>{goal.description}</Text>}
                </Pressable>
              );
            })}
          </View>
        </View>
        {!loading && goals.length === 0 && !error && <Text style={styles.subtitle}>No goals are available yet. You can still continue.</Text>}
        <Pressable disabled={loading || saving} style={styles.button} onPress={() => void save()}>
          <Text style={styles.buttonText}>{saving ? t("loading") : t("continue")}</Text>
        </Pressable>
        {error?.includes("Sign in") && <Pressable onPress={() => router.push("/account")}><Text style={styles.signIn}>Sign in</Text></Pressable>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { flexGrow: 1, padding: 24 },
  brand: { color: colors.forest, fontSize: 15, fontWeight: "800", marginBottom: 18 },
  progress: { height: 6, borderRadius: 3, backgroundColor: "#DEDCCF", marginBottom: 32 },
  progressFill: { height: 6, width: "68%", borderRadius: 3, backgroundColor: colors.antiqueGold },
  eyebrow: { color: colors.terracotta, fontWeight: "800", fontSize: 12 },
  title: { fontSize: 30, lineHeight: 38, color: colors.ink, fontWeight: "800", marginTop: 10 },
  subtitle: { color: colors.inkMuted, marginTop: 8, marginBottom: 20 },
  error: { color: colors.terracotta, marginBottom: 16 },
  goalsCard: { backgroundColor: colors.parchmentCard, borderRadius: 24, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 14 },
  goals: { gap: 10 },
  goal: { backgroundColor: colors.parchment, borderRadius: 16, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 15 },
  goalSelected: { backgroundColor: colors.forestMuted, borderColor: colors.forest },
  goalText: { color: colors.forest, fontWeight: "700" },
  goalTextSelected: { color: colors.forest },
  goalDescription: { color: colors.inkMuted, marginTop: 5, fontSize: 13 },
  button: { height: 56, borderRadius: 16, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", marginTop: "auto" },
  buttonText: { color: "white", fontWeight: "800", fontSize: 17 },
  signIn: { color: colors.forest, textAlign: "center", padding: 12, fontWeight: "700" },
});
