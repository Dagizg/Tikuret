import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Svg, { Circle } from "react-native-svg";
import { colors } from "@tikuret/design-tokens";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { ScrollStickyHeader } from "../../components/ScrollStickyHeader";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { ApiError, apiRequest } from "../../services/api";

type Session = {
  id: string;
  plannedDuration: number;
  elapsedSeconds: number;
  startedAt: string;
  lastResumedAt: string | null;
  status: string;
  taskDescription: string | null;
  actualDuration: number | null;
  distractions?: Array<{ id: string; description: string }>;
};

const durations = [5, 15, 25];
type FocusTool = "focus" | "breathing" | "step";

export default function FocusScreen() {
  const { t } = useTranslation();
  const { onScroll, headerVisible, headerOpacity } = useScrollHeader();
  const [activeTool, setActiveTool] = useState<FocusTool>("focus");
  const [selectedDuration, setSelectedDuration] = useState(25);
  const [task, setTask] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [distraction, setDistraction] = useState("");
  const distractionInputRef = useRef<TextInputInstance>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const completedSessionId = useRef<string | null>(null);
  const [breathing, setBreathing] = useState(false);
  const [breathSecondsLeft, setBreathSecondsLeft] = useState(60);
  const breathScale = useRef(new Animated.Value(1)).current;
  const breathHaloScale = useRef(new Animated.Value(1)).current;
  const [microTaskInput, setMicroTaskInput] = useState("");
  const [microTasks, setMicroTasks] = useState<
    Array<{ id: number; text: string; done: boolean }>
  >([]);
  const orderedMicroTasks = useMemo(
    () => [
      ...microTasks.filter((item) => !item.done),
      ...microTasks.filter((item) => item.done),
    ],
    [microTasks],
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!breathing) return;
    if (breathSecondsLeft <= 0) {
      setBreathing(false);
      setBreathSecondsLeft(60);
      return;
    }
    const timer = setTimeout(
      () => setBreathSecondsLeft((seconds) => seconds - 1),
      1000,
    );
    return () => clearTimeout(timer);
  }, [breathing, breathSecondsLeft]);

  useEffect(() => {
    if (!breathing) {
      breathScale.stopAnimation();
      breathScale.setValue(1);
      breathHaloScale.stopAnimation();
      breathHaloScale.setValue(1);
      return;
    }

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(breathScale, {
            toValue: 1.2,
            duration: 4000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(breathHaloScale, {
            toValue: 1.08,
            duration: 4000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.delay(4000),
          Animated.loop(
            Animated.sequence([
              Animated.timing(breathHaloScale, {
                toValue: 1.12,
                duration: 2000,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
              Animated.timing(breathHaloScale, {
                toValue: 1.08,
                duration: 2000,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
            ]),
            { iterations: 2 },
          ),
        ]),
        Animated.parallel([
          Animated.timing(breathScale, {
            toValue: 1,
            duration: 4000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(breathHaloScale, {
            toValue: 1,
            duration: 4000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [breathHaloScale, breathScale, breathing]);

  useEffect(() => {
    apiRequest<Session[]>("/api/v1/focus-sessions")
      .then((rows) => {
        const active = rows.find(
          (row) => row.status === "IN_PROGRESS" || row.status === "PAUSED",
        );
        if (active) {
          setSession(active);
          setTask(active.taskDescription ?? "");
        }
      })
      .catch((requestError) => {
        if (requestError instanceof ApiError && requestError.status === 401) {
          setError("Sign in to save focus sessions.");
        } else {
          setError(
            requestError instanceof Error
              ? requestError.message
              : t("errorGeneric"),
          );
        }
      })
      .finally(() => setLoading(false));
  }, [t]);

  const elapsed = useMemo(() => {
    if (!session) return 0;
    const additional =
      session.status === "IN_PROGRESS" && session.lastResumedAt
        ? Math.max(
            0,
            Math.floor(
              (now - new Date(session.lastResumedAt).getTime()) / 1000,
            ),
          )
        : 0;
    return session.elapsedSeconds + additional;
  }, [session, now]);
  const remaining = Math.max(
    0,
    (session?.plannedDuration ?? selectedDuration) * 60 - elapsed,
  );
  const timeLabel = `${Math.floor(remaining / 60)
    .toString()
    .padStart(2, "0")}:${(remaining % 60).toString().padStart(2, "0")}`;
  const progress = session ? remaining / (session.plannedDuration * 60) : 1;
  const breathElapsed = 60 - breathSecondsLeft;
  const breathPhase = !breathing
    ? "Ready when you are"
    : breathElapsed % 12 < 4
      ? "Breathe in"
      : breathElapsed % 12 < 8
        ? "Hold gently"
        : "Breathe out";

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const created = await apiRequest<Session>("/api/v1/focus-sessions", {
        method: "POST",
        body: JSON.stringify({
          plannedDuration: selectedDuration,
          taskDescription: task.trim() || undefined,
        }),
      });
      setSession(created);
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

  const updateSession = useCallback(
    async (action: "pause" | "resume" | "complete" | "reset") => {
      if (!session) return;
      setBusy(true);
      setError(null);
      try {
        const updated = await apiRequest<Session>(
          `/api/v1/focus-sessions/${session.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({ action, taskDescription: task.trim() }),
          },
        );
        if (action === "complete" || action === "reset") setSession(null);
        else setSession(updated);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : t("errorGeneric"),
        );
      } finally {
        setBusy(false);
      }
    },
    [session, t, task],
  );

  useEffect(() => {
    if (
      !session ||
      session.status !== "IN_PROGRESS" ||
      remaining > 0 ||
      completedSessionId.current === session.id
    )
      return;
    completedSessionId.current = session.id;
    void updateSession("complete");
  }, [remaining, session, updateSession]);

  const parkDistraction = async () => {
    distractionInputRef.current?.blur();
    Keyboard.dismiss();
    if (!session || !distraction.trim()) return;
    setError(null);
    try {
      const entry = await apiRequest<{ id: string; description: string }>(
        `/api/v1/focus-sessions/${session.id}/distractions`,
        {
          method: "POST",
          body: JSON.stringify({ description: distraction.trim() }),
        },
      );
      setSession({
        ...session,
        distractions: [...(session.distractions ?? []), entry],
      });
      setDistraction("");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("errorGeneric"),
      );
    }
  };

  const addMicroTask = () => {
    Keyboard.dismiss();
    const text = microTaskInput.trim();
    if (!text) return;
    setMicroTasks((current) => [
      { id: Date.now(), text, done: false },
      ...current,
    ]);
    setMicroTaskInput("");
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      style={styles.safe}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <Text style={styles.eyebrow}>TIKURET · ትኩረት</Text>
        <Text style={styles.title}>Focus toolkit</Text>
        <SabaeanDivider />
        <View style={styles.toolTabs}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTool === "focus" }}
            style={[
              styles.toolTab,
              activeTool === "focus" && styles.toolTabSelected,
            ]}
            onPress={() => setActiveTool("focus")}
          >
            <Text
              style={[
                styles.toolTabText,
                activeTool === "focus" && styles.toolTabTextSelected,
              ]}
            >
              Focus time
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTool === "breathing" }}
            style={[
              styles.toolTab,
              activeTool === "breathing" && styles.toolTabSelected,
            ]}
            onPress={() => setActiveTool("breathing")}
          >
            <Text
              style={[
                styles.toolTabText,
                activeTool === "breathing" && styles.toolTabTextSelected,
              ]}
            >
              Breathing break
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTool === "step" }}
            style={[
              styles.toolTab,
              activeTool === "step" && styles.toolTabSelected,
            ]}
            onPress={() => setActiveTool("step")}
          >
            <Text
              style={[
                styles.toolTabText,
                activeTool === "step" && styles.toolTabTextSelected,
              ]}
            >
              Two minute step
            </Text>
          </Pressable>
        </View>
        {loading && <ActivityIndicator color={colors.forest} />}
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {activeTool === "focus" && (
          <View style={styles.toolCard}>
            <Text style={styles.toolEyebrow}>1 · TIME ANCHOR</Text>
            <Text style={styles.cardTitle}>Visual focus timer</Text>
            {!session && (
              <>
                <Text style={styles.prompt}>{t("focusTask")}</Text>
                <TextInput
                  value={task}
                  onChangeText={setTask}
                  placeholder="Task (optional)"
                  style={styles.input}
                />
                <View style={styles.durationRow}>
                  {durations.map((duration) => (
                    <Pressable
                      key={duration}
                      style={[
                        styles.duration,
                        selectedDuration === duration &&
                          styles.durationSelected,
                      ]}
                      onPress={() => setSelectedDuration(duration)}
                    >
                      <Text
                        style={[
                          styles.durationText,
                          selectedDuration === duration &&
                            styles.durationTextSelected,
                        ]}
                      >
                        {duration} min
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            {session && (
              <Text style={styles.taskCaption}>
                {session.taskDescription || "One thing at a time."}
              </Text>
            )}
            <View style={styles.timerWrap}>
              <Svg width={164} height={164} viewBox="0 0 128 128">
                <Circle
                  cx="64"
                  cy="64"
                  r="54"
                  stroke={colors.parchmentSubtle}
                  strokeWidth="10"
                  fill="none"
                />
                <Circle
                  cx="64"
                  cy="64"
                  r="54"
                  stroke={colors.terracotta}
                  strokeWidth="10"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 54}
                  strokeDashoffset={2 * Math.PI * 54 * (1 - progress)}
                  rotation={-90}
                  origin="64, 64"
                />
              </Svg>
              <View style={styles.timerCenter}>
                <Text style={styles.time}>{timeLabel}</Text>
                <Text style={styles.timerLabel}>
                  {session?.status === "PAUSED"
                    ? "Paused"
                    : session?.status === "IN_PROGRESS"
                      ? "Focus gently"
                      : "Ready"}
                </Text>
              </View>
            </View>
            {!session && (
              <Pressable
                disabled={busy || loading}
                style={styles.primary}
                onPress={() => void start()}
              >
                <Text style={styles.primaryText}>
                  {busy ? t("loading") : t("startFocus")}
                </Text>
              </Pressable>
            )}
            {session?.status === "IN_PROGRESS" && (
              <View style={styles.actions}>
                <Pressable
                  disabled={busy}
                  style={styles.secondary}
                  onPress={() => void updateSession("pause")}
                >
                  <Text style={styles.secondaryText}>{t("pause")}</Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  style={styles.primarySmall}
                  onPress={() => void updateSession("complete")}
                >
                  <Text style={styles.primaryText}>{t("finish")}</Text>
                </Pressable>
              </View>
            )}
            {session?.status === "PAUSED" && (
              <View style={styles.actions}>
                <Pressable
                  disabled={busy}
                  style={styles.secondary}
                  onPress={() => void updateSession("reset")}
                >
                  <Text style={styles.secondaryText}>Reset</Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  style={styles.primarySmall}
                  onPress={() => void updateSession("resume")}
                >
                  <Text style={styles.primaryText}>{t("resume")}</Text>
                </Pressable>
              </View>
            )}
            {session && (
              <View style={styles.parkBox}>
                <Text style={styles.parkTitle}>Notice · Park · Return</Text>
                <Text style={styles.cardCopy}>
                  Write down a distraction, then return to your next small
                  action.
                </Text>
                <View style={styles.parkRow}>
                  <TextInput
                    ref={distractionInputRef}
                    value={distraction}
                    onChangeText={setDistraction}
                    onSubmitEditing={() => void parkDistraction()}
                    returnKeyType="done"
                    placeholder="Park a distraction"
                    style={[styles.input, styles.parkInput]}
                  />
                  <Pressable
                    onPress={() => void parkDistraction()}
                    style={styles.parkButton}
                  >
                    <Text style={styles.primaryText}>+</Text>
                  </Pressable>
                </View>
                {(session.distractions ?? []).map((item) => (
                  <Text key={item.id} style={styles.distraction}>
                    • {item.description}
                  </Text>
                ))}
              </View>
            )}
          </View>
        )}
        {activeTool === "breathing" && (
          <View style={styles.toolCard}>
            <Text style={styles.toolEyebrow}>2 · GENTLE RESET</Text>
            <Text style={styles.cardTitle}>A 60-second breathing break</Text>
            <Text style={styles.cardCopy}>
              Take a moment to notice your breath. Stop whenever you prefer.
            </Text>
            <View style={styles.breathingArea}>
              <Animated.View
                style={[
                  styles.breathHalo,
                  { transform: [{ scale: breathHaloScale }] },
                ]}
              />
              <Animated.View
                style={[
                  styles.breathCircle,
                  { transform: [{ scale: breathScale }] },
                ]}
              >
                <Text style={styles.breathPhase}>{breathPhase}</Text>
              </Animated.View>
              <Text style={styles.breathCountdown}>
                {breathing ? `${breathSecondsLeft}s remaining` : "60 seconds"}
              </Text>
            </View>
            <Pressable
              style={styles.resetButton}
              onPress={() => {
                setBreathSecondsLeft(60);
                setBreathing((current) => !current);
              }}
            >
              <Text style={styles.primaryText}>
                {breathing ? "Stop breathing break" : "Start breathing break"}
              </Text>
            </Pressable>
          </View>
        )}
        {activeTool === "step" && (
          <View style={styles.toolCard}>
            <Text style={styles.toolEyebrow}>3 · MAKE A START</Text>
            <Text style={styles.cardTitle}>Choose one two-minute step</Text>
            <Text style={styles.cardCopy}>
              Break a difficult task into a first step small enough to begin.
            </Text>
            <View style={styles.parkRow}>
              <TextInput
                value={microTaskInput}
                onChangeText={setMicroTaskInput}
                onSubmitEditing={addMicroTask}
                returnKeyType="done"
                placeholder="Write one tiny first step"
                style={[styles.input, styles.parkInput]}
              />
              <Pressable onPress={addMicroTask} style={styles.parkButton}>
                <Text style={styles.primaryText}>+</Text>
              </Pressable>
            </View>
            {microTasks.length > 0 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setMicroTasks([])}
                style={styles.clearTasksButton}
              >
                <Text style={styles.clearTasksText}>Clear list</Text>
              </Pressable>
            )}
            {orderedMicroTasks.map((item) => (
              <Pressable
                key={item.id}
                style={styles.microTask}
                onPress={() =>
                  setMicroTasks((current) =>
                    current.map((taskItem) =>
                      taskItem.id === item.id
                        ? { ...taskItem, done: !taskItem.done }
                        : taskItem,
                    ),
                  )
                }
              >
                <View
                  style={[styles.checkbox, item.done && styles.checkboxDone]}
                >
                  {item.done && <Text style={styles.checkboxCheck}>✓</Text>}
                </View>
                <Text
                  style={[
                    styles.microTaskText,
                    item.done && styles.microTaskDone,
                  ]}
                >
                  {item.text}
                </Text>
              </Pressable>
            ))}
            {microTasks.length === 0 && (
              <Text style={styles.emptyTask}>
                Your small steps will appear here.
              </Text>
            )}
          </View>
        )}
      </ScrollView>
      <ScrollStickyHeader
        title={t("focus")}
        visible={headerVisible}
        opacity={headerOpacity}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { padding: 20, paddingBottom: 36 },
  eyebrow: {
    color: colors.terracotta,
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.forest,
    marginTop: 6,
  },
  subtitle: {
    color: colors.inkMuted,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 8,
  },
  toolTabs: {
    flexDirection: "row",
    backgroundColor: colors.parchmentCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 4,
    marginTop: 12,
    gap: 4,
  },
  toolTab: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  toolTabSelected: { backgroundColor: colors.forest },
  toolTabText: {
    color: colors.inkMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  toolTabTextSelected: { color: colors.parchmentCard },
  toolCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 20,
    marginTop: 12,
  },
  toolEyebrow: {
    color: colors.terracotta,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  cardTitle: {
    color: colors.forest,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 5,
  },
  cardCopy: { color: colors.inkMuted, lineHeight: 21, marginTop: 5 },
  prompt: { color: colors.inkMuted, marginTop: 14, marginBottom: 2 },
  taskCaption: { color: colors.forest, fontWeight: "700" },
  input: {
    height: 48,
    borderRadius: 13,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    paddingHorizontal: 12,
    marginTop: 8,
    color: colors.ink,
  },
  durationRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  duration: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.parchment,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
  },
  durationSelected: {
    backgroundColor: colors.terracottaMuted,
    borderColor: colors.terracotta,
  },
  durationText: { color: colors.forest, fontWeight: "800" },
  durationTextSelected: { color: colors.terracotta },
  timerWrap: {
    width: 164,
    height: 164,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 18,
  },
  timerCenter: { position: "absolute", alignItems: "center" },
  time: {
    fontSize: 31,
    fontWeight: "800",
    color: colors.forest,
    fontVariant: ["tabular-nums"],
  },
  timerLabel: { color: colors.inkMuted, marginTop: 4, fontSize: 12 },
  error: { color: colors.terracotta, marginBottom: 10 },
  primary: {
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  primarySmall: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.parchmentCard, fontWeight: "800" },
  secondary: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  actions: { flexDirection: "row", gap: 10 },
  parkBox: {
    backgroundColor: colors.forestMuted,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    padding: 14,
    marginTop: 16,
  },
  parkTitle: { color: colors.forest, fontWeight: "800" },
  parkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  parkInput: { flex: 1 },
  parkButton: {
    width: 44,
    height: 44,
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  distraction: { color: colors.ink, marginTop: 8 },
  breathingArea: { alignItems: "center", paddingVertical: 20 },
  breathCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.forestMuted,
    borderWidth: 2,
    borderColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
  },
  breathHalo: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: `${colors.forest}35`,
    backgroundColor: `${colors.forest}08`,
  },
  breathPhase: {
    color: colors.forest,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
  },
  breathCountdown: {
    color: colors.inkMuted,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 12,
  },
  resetButton: {
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.terracotta,
    alignItems: "center",
    justifyContent: "center",
  },
  microTask: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.parchment,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    borderRadius: 13,
    padding: 11,
    marginTop: 9,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.inkMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxDone: { backgroundColor: colors.forest, borderColor: colors.forest },
  checkboxCheck: {
    color: colors.parchmentCard,
    fontSize: 13,
    fontWeight: "800",
  },
  microTaskText: { flex: 1, color: colors.ink, fontSize: 13 },
  microTaskDone: { color: colors.inkMuted, textDecorationLine: "line-through" },
  emptyTask: {
    color: colors.inkMuted,
    fontSize: 12,
    marginTop: 12,
    textAlign: "center",
  },
  clearTasksButton: {
    alignSelf: "flex-end",
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  clearTasksText: { color: colors.terracotta, fontSize: 13, fontWeight: "700" },
});
