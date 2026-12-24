import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as Notifications from "expo-notifications";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../services/api";
import {
  insideQuietHours,
  nextReminderHour,
  reminderTime,
} from "../lib/reminders";

type Preference = {
  category: string;
  label: string;
  enabled: boolean;
  preferredTime: string | null;
  quietHours: { start: string; end: string } | null;
};

type InAppNotification = {
  id: string;
  category: string;
  title: string;
  body: string;
  status: string;
  readAt: string | null;
  createdAt: string;
};

async function scheduleLocalReminders(preferences: Preference[]) {
  const permission = await Notifications.getPermissionsAsync();
  let granted = permission.granted;
  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }
  if (!granted) return { scheduled: 0, permissionDenied: true };

  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((request) => request.identifier.startsWith("tikuret-"))
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );

  let scheduled = 0;
  for (const preference of preferences) {
    if (!preference.enabled) continue;
    const time = reminderTime(preference.category, preference.preferredTime);
    if (insideQuietHours(time, preference.quietHours)) continue;
    const [hour, minute] = time.split(":").map(Number);
    await Notifications.scheduleNotificationAsync({
      identifier: `tikuret-${preference.category}`,
      content: {
        title: "Tikuret · ትኩረት",
        body: preference.label,
        data: { category: preference.category },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: hour ?? 19,
        minute: minute ?? 0,
      },
    });
    scheduled += 1;
  }
  return { scheduled, permissionDenied: false };
}

export default function NotificationSettingsScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prefs, items] = await Promise.all([
        apiRequest<Preference[]>(`/api/v1/notification-preferences?locale=${i18n.language === "en" ? "en" : "am"}`),
        apiRequest<InAppNotification[]>("/api/v1/notifications"),
      ]);
      setPreferences(prefs);
      setNotifications(items);
    } catch (requestError) {
      setError(requestError instanceof ApiError && requestError.status === 401
        ? t("signInToSave")
        : requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setLoading(false);
    }
  }, [i18n.language, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = (category: string, patch: Partial<Preference>) => {
    setPreferences((current) => current.map((preference) => (
      preference.category === category ? { ...preference, ...patch } : preference
    )));
  };

  const cycleTime = (preference: Preference) => {
    const current = reminderTime(preference.category, preference.preferredTime);
    update(preference.category, { preferredTime: nextReminderHour(current) });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await apiRequest<Preference[]>(
        `/api/v1/notification-preferences?locale=${i18n.language === "en" ? "en" : "am"}`,
        {
          method: "PUT",
          body: JSON.stringify({
            preferences: preferences.map((preference) => ({
              category: preference.category,
              enabled: preference.enabled,
              preferredTime: preference.preferredTime,
              quietHours: preference.quietHours,
            })),
          }),
        },
      );
      setPreferences(saved);
      const result = await scheduleLocalReminders(saved);
      setNotice(result.permissionDenied
        ? "Preferences saved. Notifications are turned off at the system level, so no reminders were scheduled."
        : `Preferences saved. ${result.scheduled} daily reminder${result.scheduled === 1 ? "" : "s"} scheduled on this device.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    } finally {
      setSaving(false);
    }
  };

  const markRead = async (notification: InAppNotification) => {
    if (notification.readAt) return;
    try {
      await apiRequest(`/api/v1/notifications/${notification.id}/read`, { method: "POST" });
      setNotifications((current) => current.map((item) => (
        item.id === notification.id ? { ...item, readAt: new Date().toISOString(), status: "READ" } : item
      )));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
    }
  };

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => subscription.remove();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />
        <Text style={styles.lead}>
          Choose the reminders that help you. Quiet hours are respected automatically, and you can change or stop reminders at any time.
        </Text>
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {notice && <Text style={styles.success}>{notice}</Text>}
        {loading && <ActivityIndicator color={colors.forest} style={styles.loading} />}

        {!loading && preferences.map((preference) => {
          const time = reminderTime(preference.category, preference.preferredTime);
          const quiet = insideQuietHours(time, preference.quietHours);
          return (
            <View key={preference.category} style={styles.card}>
              <View style={styles.preferenceHead}>
                <View style={styles.preferenceCopy}>
                  <Text style={styles.preferenceTitle}>{preference.label}</Text>
                  <Text style={styles.meta}>
                    {preference.enabled ? `Reminder around ${time}` : "Off"}
                    {preference.enabled && quiet ? " · within quiet hours" : ""}
                  </Text>
                </View>
                <Switch
                  value={preference.enabled}
                  onValueChange={(value) => update(preference.category, { enabled: value })}
                  trackColor={{ false: colors.parchmentSubtle, true: colors.forest }}
                  thumbColor={colors.parchmentCard}
                />
              </View>
              {preference.enabled && (
                <View style={styles.actions}>
                  <Pressable style={styles.timeButton} onPress={() => cycleTime(preference)}>
                    <Text style={styles.timeText}>Change time · {time}</Text>
                  </Pressable>
                  {quiet && <Text style={styles.quiet}>This time falls inside quiet hours ({preference.quietHours?.start}–{preference.quietHours?.end}).</Text>}
                </View>
              )}
            </View>
          );
        })}

        {!loading && preferences.length > 0 && (
          <Pressable disabled={saving} style={[styles.primary, saving && styles.disabled]} onPress={() => void save()}>
            <Text style={styles.primaryText}>{saving ? t("loading") : "Save and schedule reminders"}</Text>
          </Pressable>
        )}

        <Text style={styles.sectionTitle}>In-app messages</Text>
        {notifications.length === 0 ? (
          <View style={styles.card}><Text style={styles.copy}>No messages yet. Reminders and updates will appear here.</Text></View>
        ) : notifications.map((notification) => (
          <Pressable
            key={notification.id}
            style={[styles.card, !notification.readAt && styles.unread]}
            onPress={() => void markRead(notification)}
          >
            <View style={styles.preferenceHead}>
              <Text style={styles.preferenceTitle}>{notification.title}</Text>
              {!notification.readAt && <View style={styles.dot} />}
            </View>
            <Text style={styles.copy}>{notification.body}</Text>
            <Text style={styles.meta}>{new Date(notification.createdAt).toLocaleString()}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={t("reminders")}
        onBack={() => router.back()}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingHorizontal: 20, paddingBottom: 44 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  lead: { color: colors.inkMuted, lineHeight: 21, marginTop: 12 },
  loading: { marginTop: 30 },
  error: { color: colors.terracotta, marginTop: 12, lineHeight: 20 },
  success: { color: colors.forest, marginTop: 12, fontWeight: "700", lineHeight: 20 },
  card: { backgroundColor: colors.parchmentCard, borderRadius: 18, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 16, marginTop: 11 },
  unread: { borderColor: colors.forest, backgroundColor: colors.forestMuted },
  preferenceHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  preferenceCopy: { flex: 1 },
  preferenceTitle: { color: colors.ink, fontWeight: "800", fontSize: 15, flexShrink: 1 },
  copy: { color: colors.inkMuted, lineHeight: 21, marginTop: 5 },
  meta: { color: colors.inkMuted, fontSize: 12, marginTop: 4 },
  actions: { marginTop: 10 },
  timeButton: { alignSelf: "flex-start", backgroundColor: colors.parchmentSubtle, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8 },
  timeText: { color: colors.forest, fontWeight: "700", fontSize: 12 },
  quiet: { color: colors.terracotta, fontSize: 11, marginTop: 7, lineHeight: 16 },
  primary: { backgroundColor: colors.forest, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryText: { color: "white", fontWeight: "800" },
  disabled: { opacity: 0.45 },
  sectionTitle: { color: colors.forest, fontSize: 18, fontWeight: "800", marginTop: 24, marginBottom: 2 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.terracotta },
});
