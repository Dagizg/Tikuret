import { useEffect, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { ApiError, apiRequest } from "../services/api";

type Goal = { id: string; key: string; name: string; description: string | null };
type UserGoal = { goalId: string; priority: number };

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signInRequired, setSignInRequired] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<Goal[]>("/api/v1/goals"),
      apiRequest<UserGoal[]>("/api/v1/users/me/goals").catch((requestError: unknown) => {
        if (requestError instanceof ApiError && requestError.status === 401) return [];
        throw requestError;
      }),
    ]).then(([available, current]) => {
      setGoals(available);
      setSelected(current.sort((a, b) => a.priority - b.priority).map((item) => item.goalId));
    }).catch((requestError) => {
      const needsSignIn = requestError instanceof ApiError && requestError.status === 401;
      setSignInRequired(needsSignIn);
      setError(needsSignIn
        ? "Sign in to save your learning goals."
        : requestError instanceof Error ? requestError.message : t("errorGeneric"));
    }).finally(() => setLoading(false));
  }, [t]);

  const toggleGoal = (id: string) => {
    setSelected((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : current.length < 3 ? [...current, id] : current);
  };

  const save = async () => {
    if (selected.length === 0) {
      setError("Select at least one goal to continue.");
      return;
    }
    setSaving(true);
    setError(null);
    setSignInRequired(false);
    try {
      await apiRequest("/api/v1/users/me/goals", {
        method: "PUT",
        body: JSON.stringify({ goals: selected.map((goalId, index) => ({ goalId, priority: index + 1 })) }),
      });
      await apiRequest("/api/v1/onboarding/complete", { method: "POST" });
      router.replace("/(tabs)");
    } catch (requestError) {
      const needsSignIn = requestError instanceof ApiError && requestError.status === 401;
      setSignInRequired(needsSignIn);
      setError(needsSignIn
        ? "Sign in to save your learning goals."
        : requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <View style={styles.progress}><View style={styles.progressFill} /></View>
        <Text style={styles.subtitle}>Choose one to three priorities. You can change them later.</Text>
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
        {!loading && goals.length > 0 && selected.length === 0 && (
          <Text style={styles.selectionHint}>Select at least one goal to continue.</Text>
        )}
        {!loading && goals.length === 0 && !error && (
          <Text style={styles.subtitle}>No goals are available right now. Please try again later.</Text>
        )}
      </ScrollView>
      <View style={styles.footer}>
        {signInRequired && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/account", params: { returnTo: "onboarding" } })}
          >
            <Text style={styles.signIn}>Sign in</Text>
          </Pressable>
        )}
        <Pressable
          disabled={loading || saving || goals.length === 0 || selected.length === 0}
          style={[styles.button, (loading || saving || goals.length === 0 || selected.length === 0) && styles.buttonDisabled]}
          onPress={() => void save()}
        >
          <Text style={styles.buttonText}>{saving ? t("loading") : t("continue")}</Text>
        </Pressable>
      </View>
      <PageStickyHeader
        scrollY={scrollY}
        title="What would you like to grow?"
        subtitle="PERSONAL GOALS · ግቦች"
        titleStartSize={18}
        titleCompactSize={15}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  progress: { height: 6, borderRadius: 3, backgroundColor: "#DEDCCF", marginTop: 4, marginBottom: 24 },
  progressFill: { height: 6, width: "68%", borderRadius: 3, backgroundColor: colors.antiqueGold },
  subtitle: { color: colors.inkMuted, marginTop: 8, marginBottom: 20 },
  selectionHint: { color: colors.inkMuted, marginTop: 12, marginBottom: 8 },
  error: { color: colors.terracotta, marginBottom: 16 },
  goalsCard: { backgroundColor: colors.parchmentCard, borderRadius: 24, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 14 },
  goals: { gap: 10 },
  goal: { backgroundColor: colors.parchment, borderRadius: 16, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 15 },
  goalSelected: { backgroundColor: colors.forestMuted, borderColor: colors.forest },
  goalText: { color: colors.forest, fontWeight: "700" },
  goalTextSelected: { color: colors.forest },
  goalDescription: { color: colors.inkMuted, marginTop: 5, fontSize: 13 },
  footer: { backgroundColor: colors.supportingNeutral, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.parchmentBorder },
  button: { height: 56, borderRadius: 16, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center" },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: "white", fontWeight: "800", fontSize: 17 },
  signIn: { color: colors.forest, textAlign: "center", padding: 12, fontWeight: "700" },
});
