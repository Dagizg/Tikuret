import { useState } from "react";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest } from "../services/api";

export default function GuardianConsentScreen() {
  const { t } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    setMessage(null);
    if (code.trim().length < 20) {
      setStatus("error");
      setMessage("Enter the full consent code from the guardian email.");
      return;
    }
    setStatus("submitting");
    try {
      await apiRequest("/api/v1/auth/guardian-consent", {
        method: "POST",
        body: JSON.stringify({ token: code.trim() }),
      });
      setStatus("success");
      setMessage("Guardian consent confirmed. You can now start the self-reflection.");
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
        <SabaeanDivider />
        <View style={styles.card}>
          <Text style={styles.copy}>
            A parent or guardian must confirm consent before a learner under 18 can use the optional attention self-reflection.
            Ask them to open the email from Tikuret and share the consent code with you.
          </Text>
          <Text style={styles.label}>Guardian consent code</Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Paste the code from the email"
            style={styles.input}
          />
          {message && (
            <Text accessibilityRole="alert" style={status === "success" ? styles.success : styles.error}>{message}</Text>
          )}
          <Pressable
            disabled={status === "submitting"}
            style={[styles.primary, status === "submitting" && styles.disabled]}
            onPress={() => void submit()}
          >
            <Text style={styles.primaryText}>{status === "submitting" ? t("loading") : "Confirm guardian consent"}</Text>
          </Pressable>
          {status === "success" && (
            <Pressable style={styles.secondary} onPress={() => router.replace("/assessment")}>
              <Text style={styles.secondaryText}>Start the self-reflection</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Consent is optional</Text>
          <Text style={styles.copy}>
            You can decline the self-reflection and still use every lesson, focus tool, and habit feature in Tikuret.
          </Text>
        </View>
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title="Guardian consent"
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
  card: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 18, marginTop: 14 },
  copy: { color: colors.inkMuted, lineHeight: 22, marginTop: 6 },
  label: { color: colors.ink, fontWeight: "700", marginTop: 16, marginBottom: 6 },
  input: { height: 52, borderRadius: 13, borderWidth: 1, borderColor: colors.parchmentBorder, backgroundColor: colors.parchment, paddingHorizontal: 13, color: colors.ink },
  primary: { backgroundColor: colors.forest, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 16 },
  primaryText: { color: "white", fontWeight: "800" },
  secondary: { borderWidth: 1, borderColor: colors.forest, borderRadius: 14, height: 48, alignItems: "center", justifyContent: "center", marginTop: 10 },
  secondaryText: { color: colors.forest, fontWeight: "800" },
  disabled: { opacity: 0.45 },
  error: { color: colors.terracotta, marginTop: 12, lineHeight: 20 },
  success: { color: colors.forest, marginTop: 12, lineHeight: 20, fontWeight: "700" },
  notice: { backgroundColor: colors.forestMuted, borderRadius: 18, borderWidth: 1, borderColor: `${colors.forest}25`, padding: 16, marginTop: 14 },
  noticeTitle: { color: colors.forest, fontWeight: "800" },
});
