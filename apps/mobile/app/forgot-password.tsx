import { useState } from "react";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { useResponsive } from "../hooks/useResponsive";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../services/api";

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const { isLargeScreen: isWebLarge } = useResponsive();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requestCode = async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const response = await apiRequest<{ status: string; devToken?: string }>("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setDevToken(response.devToken ?? null);
      setStep("reset");
      setMessage("If an account exists for this email, a reset code has been sent. It expires in 60 minutes.");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    setError(null);
    setMessage(null);
    if (password.length < 10) {
      setError("Choose a password with at least 10 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await apiRequest("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: token.trim(), password }),
      });
      setStep("done");
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />

        {step === "request" && (
          <View style={[styles.card, isWebLarge && styles.cardLarge]}>
            <Text style={styles.copy}>Enter the email address for your account. We will send a reset code if the account exists.</Text>
            <Text style={styles.label}>{t("email")}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={styles.input}
            />
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void requestCode()}>
              <Text style={styles.primaryText}>{busy ? t("loading") : "Send reset code"}</Text>
            </Pressable>
          </View>
        )}

        {step === "reset" && (
          <View style={[styles.card, isWebLarge && styles.cardLarge]}>
            {message && <Text style={styles.success}>{message}</Text>}
            {devToken && (
              <View style={styles.devBox}>
                <Text style={styles.devTitle}>Development code</Text>
                <Text selectable style={styles.devCode}>{devToken}</Text>
                <Text style={styles.devNote}>Shown only outside production. Copy it into the field below.</Text>
              </View>
            )}
            <Text style={styles.label}>Reset code</Text>
            <TextInput value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} style={styles.input} />
            <Text style={styles.label}>New password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              style={styles.input}
            />
            <Text style={styles.label}>Confirm new password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
              style={styles.input}
            />
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={() => void resetPassword()}>
              <Text style={styles.primaryText}>{busy ? t("loading") : "Set new password"}</Text>
            </Pressable>
            <Pressable style={styles.secondary} onPress={() => setStep("request")}>
              <Text style={styles.secondaryText}>Use a different email</Text>
            </Pressable>
          </View>
        )}

        {step === "done" && (
          <View style={[styles.card, isWebLarge && styles.cardLarge]}>
            <Text style={styles.success}>Your password has been updated. Sign in with your new password.</Text>
            <Pressable style={styles.primary} onPress={() => router.replace("/account")}>
              <Text style={styles.primaryText}>{t("signIn")}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={step === "done" ? "Password reset" : "Reset your password"}
        onBack={() => router.replace("/account")}
        backLabel={t("signIn")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingTop: 4, paddingBottom: 32 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  card: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18 },
  cardLarge: { width: "100%", maxWidth: 520, alignSelf: "center", padding: 28 },
  copy: { color: colors.inkMuted, lineHeight: 21 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 16, marginBottom: 6 },
  input: { height: 52, borderRadius: 13, borderWidth: 1, borderColor: colors.parchmentBorder, backgroundColor: colors.parchment, paddingHorizontal: 13, color: colors.ink },
  primary: { backgroundColor: colors.forest, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 16 },
  primaryText: { color: "white", fontWeight: "800" },
  secondary: { alignItems: "center", padding: 14 },
  secondaryText: { color: colors.forest, fontWeight: "700" },
  disabled: { opacity: 0.45 },
  error: { color: colors.terracotta, marginTop: 12, lineHeight: 20 },
  success: { color: colors.forest, marginTop: 4, lineHeight: 21, fontWeight: "700" },
  devBox: { backgroundColor: colors.forestMuted, borderRadius: 14, padding: 13, marginTop: 12 },
  devTitle: { color: colors.forest, fontWeight: "800", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  devCode: { color: colors.ink, fontWeight: "700", marginTop: 6 },
  devNote: { color: colors.inkMuted, fontSize: 11, marginTop: 6, lineHeight: 16 },
});
