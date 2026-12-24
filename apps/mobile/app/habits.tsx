import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Alert,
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
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { OfflineBanner } from "../components/OfflineBanner";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest, queueHabitEntry } from "../services/api";

type HabitEntry = { id: string; entryDate: string; completedAt: string; notes: string | null };
type Habit = {
  id: string;
  name: string;
  description: string | null;
  frequency: number[];
  status: string;
  entries: HabitEntry[];
};

const weekdays = [
  { value: 0, short: "Sun", am: "እሑ" },
  { value: 1, short: "Mon", am: "ሰኞ" },
  { value: 2, short: "Tue", am: "ማክ" },
  { value: 3, short: "Wed", am: "ረቡ" },
  { value: 4, short: "Thu", am: "ሐሙ" },
  { value: 5, short: "Fri", am: "ዓር" },
  { value: 6, short: "Sat", am: "ቅዳ" },
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isNetworkFailure(error: unknown) {
  return !(error instanceof ApiError);
}

export default function HabitsScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setHabits(await apiRequest<Habit[]>("/api/v1/habits"));
    } catch (requestError) {
      setError(requestError instanceof ApiError && requestError.status === 401
        ? t("signInToSave")
        : requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const createHabit = async () => {
    setError(null);
    if (!name.trim()) {
      setError("Give your habit a short name.");
      return;
    }
    if (frequency.length === 0) {
      setError("Choose at least one day for this habit.");
      return;
    }
    setBusy(true);
    try {
      await apiRequest("/api/v1/habits", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          frequency,
        }),
      });
      setName("");
      setDescription("");
      setFrequency([0, 1, 2, 3, 4, 5, 6]);
      setCreating(false);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const checkIn = async (habit: Habit) => {
    setError(null);
    setNotice(null);
    const entryDate = todayIso();
    try {
      await apiRequest(`/api/v1/habits/${habit.id}/entries`, {
        method: "POST",
        body: JSON.stringify({ entryDate }),
      });
      await load();
    } catch (requestError) {
      if (isNetworkFailure(requestError)) {
        await queueHabitEntry(habit.id, entryDate);
        setNotice(t("habitQueued"));
      } else {
        setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
      }
    }
  };

  const removeHabit = (habit: Habit) => {
    Alert.alert("Delete habit?", `“${habit.name}” and its check-ins will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void apiRequest(`/api/v1/habits/${habit.id}`, { method: "DELETE" })
            .then(() => load())
            .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : t("errorGeneric")));
        },
      },
    ]);
  };

  const toggleWeekday = (value: number) => {
    setFrequency((current) => current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value].sort((left, right) => left - right));
  };

  const today = todayIso();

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
        <Text style={styles.lead}>
          Habits turn intentions into small, repeatable actions. Keep them gentle and realistic.
        </Text>
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {notice && <Text style={styles.success}>{notice}</Text>}
        {loading && <ActivityIndicator color={colors.forest} style={styles.loading} />}

        {!loading && habits.length === 0 && !creating && (
          <View style={styles.card}>
            <Text style={styles.emptyTitle}>No habits yet</Text>
            <Text style={styles.copy}>Start with one small habit you can do most days, such as planning tomorrow for five minutes.</Text>
          </View>
        )}

        {habits.map((habit) => {
          const doneToday = habit.entries.some((entry) => entry.entryDate.slice(0, 10) === today);
          const thisWeek = habit.entries.filter((entry) => {
            const date = new Date(`${entry.entryDate.slice(0, 10)}T00:00:00.000Z`).getTime();
            return Date.now() - date < 7 * 24 * 60 * 60 * 1000;
          }).length;
          return (
            <View key={habit.id} style={styles.card}>
              <View style={styles.habitHead}>
                <View style={styles.habitCopy}>
                  <Text style={styles.habitName}>{habit.name}</Text>
                  {habit.description && <Text style={styles.copy}>{habit.description}</Text>}
                </View>
                <Pressable accessibilityLabel={`Delete ${habit.name}`} onPress={() => removeHabit(habit)} hitSlop={10}>
                  <Text style={styles.remove}>✕</Text>
                </Pressable>
              </View>
              <View style={styles.dayRow}>
                {weekdays.map((day) => (
                  <View key={day.value} style={[styles.dayChip, habit.frequency.includes(day.value) && styles.dayChipActive]}>
                    <Text style={[styles.dayChipText, habit.frequency.includes(day.value) && styles.dayChipTextActive]}>
                      {i18n.language === "am" ? day.am : day.short}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={styles.meta}>{thisWeek} {thisWeek === 1 ? "check-in" : "check-ins"} this week</Text>
              <Pressable
                disabled={doneToday}
                style={[styles.checkButton, doneToday && styles.checkButtonDone]}
                onPress={() => void checkIn(habit)}
              >
                <Text style={[styles.checkButtonText, doneToday && styles.checkButtonTextDone]}>
                  {doneToday ? "✓ Done today" : "Check in for today"}
                </Text>
              </Pressable>
            </View>
          );
        })}

        {creating ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>New habit</Text>
            <Text style={styles.label}>Name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Plan tomorrow for 5 minutes" style={styles.input} />
            <Text style={styles.label}>Why it helps (optional)</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="A short note to your future self"
              multiline
              style={[styles.input, styles.multiline]}
            />
            <Text style={styles.label}>Days</Text>
            <View style={styles.dayRow}>
              {weekdays.map((day) => (
                <Pressable
                  key={day.value}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: frequency.includes(day.value) }}
                  style={[styles.dayChip, frequency.includes(day.value) && styles.dayChipActive]}
                  onPress={() => toggleWeekday(day.value)}
                >
                  <Text style={[styles.dayChipText, frequency.includes(day.value) && styles.dayChipTextActive]}>
                    {i18n.language === "am" ? day.am : day.short}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void createHabit()}>
              <Text style={styles.primaryText}>{busy ? t("loading") : "Create habit"}</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={() => setCreating(false)}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.secondary} onPress={() => setCreating(true)}>
            <Text style={styles.secondaryText}>Add a habit</Text>
          </Pressable>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title="Small daily habits"
        onBack={() => router.back()}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 44 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  lead: { color: colors.inkMuted, lineHeight: 21, marginTop: 12 },
  loading: { marginTop: 30 },
  error: { color: colors.terracotta, marginTop: 12, lineHeight: 20 },
  success: { color: colors.forest, marginTop: 12, fontWeight: "700", lineHeight: 20 },
  card: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 17, marginTop: 13 },
  emptyTitle: { color: colors.ink, fontWeight: "800", fontSize: 16 },
  cardTitle: { color: colors.ink, fontWeight: "800", fontSize: 17, marginBottom: 4 },
  copy: { color: colors.inkMuted, lineHeight: 21, marginTop: 4 },
  habitHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  habitCopy: { flex: 1 },
  habitName: { color: colors.ink, fontWeight: "800", fontSize: 17 },
  remove: { color: colors.terracotta, fontSize: 16, fontWeight: "800", padding: 4 },
  dayRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  dayChip: { minWidth: 40, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.parchmentBorder, alignItems: "center", backgroundColor: colors.parchment },
  dayChipActive: { backgroundColor: colors.forest, borderColor: colors.forest },
  dayChipText: { color: colors.inkMuted, fontWeight: "700", fontSize: 11 },
  dayChipTextActive: { color: "white" },
  meta: { color: colors.inkMuted, fontSize: 12, marginTop: 10 },
  checkButton: { height: 44, borderRadius: 12, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", marginTop: 12 },
  checkButtonDone: { backgroundColor: colors.forestMuted, borderWidth: 1, borderColor: `${colors.forest}35` },
  checkButtonText: { color: "white", fontWeight: "800" },
  checkButtonTextDone: { color: colors.forest },
  primary: { backgroundColor: colors.forest, height: 50, borderRadius: 13, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryText: { color: "white", fontWeight: "800" },
  secondary: { borderWidth: 1, borderColor: colors.forest, borderRadius: 14, height: 50, alignItems: "center", justifyContent: "center", marginTop: 12 },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  disabled: { opacity: 0.45 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 12, marginBottom: 6 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.parchmentBorder, backgroundColor: colors.parchment, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink },
  multiline: { minHeight: 74, textAlignVertical: "top" },
});
