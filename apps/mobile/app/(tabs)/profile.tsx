import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../../components/SabaeanDivider";
import { useResponsive } from "../../hooks/useResponsive";
import { useScrollHeader } from "../../hooks/useScrollHeader";
import { usePageContentPadding } from "../../hooks/usePageContentPadding";
import { ApiError, apiRequest, clearSession } from "../../services/api";
import { changeAppLanguage } from "../../services/language";

type User = {
  email: string;
  profile: {
    displayName: string;
    preferredLanguage: string;
    timezone: string;
  } | null;
};

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<User>("/api/v1/users/me")
      .then(setUser)
      .catch((requestError) =>
        setError(
          requestError instanceof ApiError && requestError.status === 401
            ? t("signInAccountError")
            : requestError instanceof Error
              ? requestError.message
              : t("errorGeneric"),
        ),
      )
      .finally(() => setLoading(false));
  }, [t]);

  const changeLanguage = async (language: "am" | "en") => {
    setError(null);
    await changeAppLanguage(language);
    try {
      await apiRequest("/api/v1/users/me", {
        method: "PATCH",
        body: JSON.stringify({ preferredLanguage: language }),
      });
      setUser((current) =>
        current
          ? {
              ...current,
              profile: current.profile
                ? { ...current.profile, preferredLanguage: language }
                : null,
            }
          : current,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("errorGeneric"),
      );
    }
  };

  const signOut = async () => {
    setError(null);
    try {
      await apiRequest("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Local sign-out must still happen when the server cannot be reached.
    }
    try {
      await clearSession();
      router.replace("/account");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t("errorGeneric"),
      );
    }
  };

  const deleteAccount = () =>
    Alert.alert(
      t("deleteAccountTitle"),
      t("deleteAccountBody"),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("deleteAccount"),
          style: "destructive",
          onPress: () => {
            void apiRequest("/api/v1/users/me", { method: "DELETE" })
              .then(async () => {
                await clearSession();
                router.replace(Platform.OS === "web" ? "/account" : "/welcome");
              })
              .catch((requestError: unknown) =>
                setError(
                  requestError instanceof Error
                    ? requestError.message
                    : t("errorGeneric"),
                ),
              );
          },
        },
      ],
    );

  return (
    <SafeAreaView
      edges={["top", "left", "right", "bottom"]}
      style={styles.safe}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <>
        <SabaeanDivider />
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {loading && <Text style={styles.copy}>{t("loadingAccount")}</Text>}
        {user ? (
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user.profile?.displayName.slice(0, 1) ?? "ት"}
              </Text>
            </View>
            <Text style={styles.name}>
              {user.profile?.displayName ?? t("tikuretLearner")}
            </Text>
            <Text style={styles.copy}>{user.email}</Text>
            <Text style={styles.meta}>
              {user.profile?.timezone ?? "Africa/Addis_Ababa"}
            </Text>
          </View>
        ) : (
          !loading && (
            <View style={styles.profileCard}>
              <Text style={styles.name}>{t("yourLearningSpace")}</Text>
              <Text style={styles.copy}>{t("signInSyncCopy")}</Text>
              <Pressable
                style={styles.primary}
                onPress={() => router.push("/account")}
              >
                <Text style={styles.primaryText}>{t("signIn")}</Text>
              </Pressable>
            </View>
          )
        )}
        <Text style={styles.sectionTitle}>{t("yourLearning")}</Text>
        <SettingRow
          label={t("library")}
          detail={t("libraryDetail")}
          onPress={() => router.push("/library")}
        />
        <SettingRow
          label={t("selfReflection")}
          detail={t("selfReflectionDetail")}
          onPress={() => router.push("/assessment")}
        />
        <SettingRow
          label={t("habits")}
          detail={t("habitsDetail")}
          onPress={() => router.push("/habits")}
        />
        <SettingRow
          label={t("reflection")}
          detail={t("reflectionDetail")}
          onPress={() => router.push("/reflection")}
        />
        <SettingRow
          label={t("learningGoals")}
          detail={t("learningGoalsDetail")}
          onPress={() => router.push("/onboarding")}
        />
        <Text style={styles.sectionTitle}>{t("preferences")}</Text>
        <SettingRow
          label={t("reminders")}
          detail={t("remindersDetail")}
          onPress={() => router.push("/notifications")}
        />
        <SettingRow
          label={t("verifyEmail")}
          detail={t("verifyEmailDetail")}
          onPress={() => router.push("/verify-email")}
        />
        <SettingRow
          label={t("privacy")}
          detail={t("privacyDetail")}
          onPress={() => router.push("/privacy")}
        />
        <View style={styles.preferenceRow}>
          <View>
            <Text style={styles.rowTitle}>{t("language")}</Text>
            <Text style={styles.rowDetail}>{t("languageDetail")}</Text>
          </View>
          <View style={styles.languageButtons}>
            {(["am", "en"] as const).map((language) => (
              <Pressable
                key={language}
                accessibilityRole="button"
                accessibilityState={{ selected: i18n.language === language }}
                style={[
                  styles.languageButton,
                  i18n.language === language && styles.languageSelected,
                ]}
                onPress={() => void changeLanguage(language)}
              >
                <Text
                  style={[
                    styles.languageText,
                    i18n.language === language && styles.languageTextSelected,
                  ]}
                >
                  {language === "am" ? "አማ" : "EN"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {user && (
          <Pressable style={styles.secondary} onPress={() => void signOut()}>
            <Text style={styles.secondaryText}>{t("signOut")}</Text>
          </Pressable>
        )}
        {user && (
          <Pressable style={styles.delete} onPress={deleteAccount}>
            <Text style={styles.deleteText}>{t("deleteAccount")}</Text>
          </Pressable>
        )}
        </>
      </ScrollView>
      <PageStickyHeader scrollY={scrollY} title={t("profile")} />
    </SafeAreaView>
  );
}

function SettingRow({
  label,
  detail,
  onPress,
}: {
  label: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{label}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
      <Text style={styles.arrow}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 36 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  error: { color: colors.terracotta, marginBottom: 10 },
  profileCard: {
    backgroundColor: colors.parchmentCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 20,
    alignItems: "center",
    marginTop: 12,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 23,
    backgroundColor: colors.forestMuted,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.forest, fontSize: 28, fontWeight: "800" },
  name: { color: colors.ink, fontWeight: "800", fontSize: 18, marginTop: 12 },
  copy: {
    color: colors.inkMuted,
    lineHeight: 21,
    marginTop: 5,
    textAlign: "center",
  },
  meta: { color: colors.inkMuted, marginTop: 6, fontSize: 12 },
  sectionTitle: {
    color: colors.forest,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 23,
    marginBottom: 9,
  },
  row: {
    minHeight: 66,
    backgroundColor: colors.parchmentCard,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    paddingHorizontal: 15,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  rowCopy: { flex: 1 },
  rowTitle: { color: colors.ink, fontWeight: "700" },
  rowDetail: { color: colors.inkMuted, fontSize: 12, marginTop: 3 },
  arrow: { fontSize: 24, color: colors.forest, paddingLeft: 12 },
  preferenceRow: {
    minHeight: 66,
    backgroundColor: colors.parchmentCard,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  languageButtons: {
    flexDirection: "row",
    backgroundColor: colors.parchmentSubtle,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  languageButton: {
    minWidth: 42,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  languageSelected: { backgroundColor: colors.forest },
  languageText: { color: colors.inkMuted, fontWeight: "800" },
  languageTextSelected: { color: colors.parchmentCard },
  notice: {
    backgroundColor: colors.forestMuted,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: `${colors.forest}25`,
    padding: 15,
    marginTop: 20,
  },
  noticeTitle: { color: colors.forest, fontWeight: "800" },
  primary: {
    alignSelf: "stretch",
    backgroundColor: colors.forest,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 15,
  },
  primaryText: { color: colors.parchmentCard, fontWeight: "800" },
  secondary: {
    height: 50,
    backgroundColor: colors.parchmentCard,
    borderWidth: 1,
    borderColor: colors.forest,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  delete: { alignItems: "center", padding: 14 },
  deleteText: { color: colors.terracotta, fontWeight: "700" },
});
