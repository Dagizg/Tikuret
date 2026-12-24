import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../services/api";

export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [code, setCode] = useState("");
  const [devToken, setDevToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "busy" | "sent" | "verified" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const resend = async () => {
    setStatus("busy");
    setMessage(null);
    try {
      const response = await apiRequest<{ status: string; devToken?: string }>("/api/v1/auth/resend-verification", {
        method: "POST",
      });
      if (response.status === "already_verified") {
        setStatus("verified");
        setMessage("This email is already verified.");
        return;
      }
      setDevToken(response.devToken ?? null);
      setStatus("sent");
      setMessage("A verification code has been sent to your email. It expires in 24 hours.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof ApiError && error.status === 401
        ? "Sign in first, then request a new verification code."
        : error instanceof Error ? error.message : t("errorGeneric"));
    }
  };

  const verify = async () => {
    setStatus("busy");
    setMessage(null);
    try {
      await apiRequest("/api/v1/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: code.trim() }),
      });
      setStatus("verified");
      setMessage("Your email is verified. Thank you.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof ApiError ? error.message : t("errorGeneric"));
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
        <View style={styles.card}>
          <Text style={styles.copy}>
            Verifying your email keeps your account secure and helps you recover it later. Enter the code from the Tikuret email,
            or request a new one.
          </Text>
          <Text style={styles.label}>Verification code</Text>
          <TextInput value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} style={styles.input} />
          {message && (
            <Text accessibilityRole="alert" style={status === "error" ? styles.error : styles.success}>{message}</Text>
          )}
          {devToken && (
            <View style={styles.devBox}>
              <Text style={styles.devTitle}>Development code</Text>
              <Text selectable style={styles.devCode}>{devToken}</Text>
            </View>
          )}
          <Pressable disabled={status === "busy"} style={[styles.primary, status === "busy" && styles.disabled]} onPress={() => void verify()}>
            <Text style={styles.primaryText}>{status === "busy" ? t("loading") : "Verify email"}</Text>
          </Pressable>
          <Pressable disabled={status === "busy"} style={styles.secondary} onPress={() => void resend()}>
            <Text style={styles.secondaryText}>Send a new code</Text>
          </Pressable>
          {status === "verified" && (
            <Pressable
              style={styles.secondary}
              onPress={() => returnTo === "onboarding" ? router.back() : router.replace("/(tabs)/profile")}
            >
              <Text style={styles.secondaryText}>{returnTo === "onboarding" ? t("continue") : t("profile")}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title="Verify your email"
        onBack={() => router.back()}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingTop: 4, paddingBottom: 32 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  card: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18 },
  copy: { color: colors.inkMuted, lineHeight: 21 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 16, marginBottom: 6 },
  input: { height: 52, borderRadius: 13, borderWidth: 1, borderColor: colors.parchmentBorder, backgroundColor: colors.parchment, paddingHorizontal: 13, color: colors.ink },
  primary: { backgroundColor: colors.forest, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 16 },
  primaryText: { color: "white", fontWeight: "800" },
  secondary: { alignItems: "center", padding: 14 },
  secondaryText: { color: colors.forest, fontWeight: "700" },
  disabled: { opacity: 0.45 },
  error: { color: colors.terracotta, marginTop: 12, lineHeight: 20 },
  success: { color: colors.forest, marginTop: 12, lineHeight: 21, fontWeight: "700" },
  devBox: { backgroundColor: colors.forestMuted, borderRadius: 14, padding: 13, marginTop: 12 },
  devTitle: { color: colors.forest, fontWeight: "800", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  devCode: { color: colors.ink, fontWeight: "700", marginTop: 6 },
});
