import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { loginSchema, registerSchema } from "@tikuret/contracts";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { useResponsive } from "../hooks/useResponsive";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";
import { ApiError, apiRequest, saveSession } from "../services/api";

type FormFields = { email: string; password: string; displayName: string };
type SessionResponse = { accessToken: string; refreshToken: string; emailVerificationSent?: boolean; canAccessAdmin?: boolean };

export default function AccountScreen() {
  const { t, i18n } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { isWeb, isTablet, isDesktop } = useResponsive();
  const isWebLarge = isWeb && (isTablet || isDesktop);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<FormFields>({
    defaultValues: { email: "", password: "", displayName: "" },
  });

  const submit = handleSubmit(async (form) => {
    setError(null);
    const schema = registering ? registerSchema : loginSchema;
    const input = registering
      ? schema.safeParse({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        displayName: form.displayName.trim(),
        preferredLanguage: i18n.language === "am" ? "am" : "en",
      })
      : schema.safeParse({ email: form.email.trim().toLowerCase(), password: form.password });
    if (!input.success) {
      setError(input.error.issues[0]?.message ?? t("errorGeneric"));
      return;
    }

    setSubmitting(true);
    try {
      const path = registering ? "/api/v1/auth/register" : "/api/v1/auth/login";
      const session = await apiRequest<SessionResponse>(path, {
        method: "POST",
        body: JSON.stringify(input.data),
      });
      await saveSession(session.accessToken, session.refreshToken);
      if (session.emailVerificationSent) {
        router.replace(returnTo === "onboarding"
          ? { pathname: "/verify-email", params: { returnTo: "onboarding" } }
          : "/verify-email");
      } else if (returnTo === "onboarding") {
        router.replace("/onboarding");
      } else {
        router.replace("/(tabs)");
      }
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <View style={styles.headerSpacer} />
          <View style={styles.form}>
            <View style={[styles.card, isWebLarge && styles.cardLarge]}>
              {registering && (
                <FormInput control={control} name="displayName" label={t("displayName")} error={errors.displayName?.message} />
              )}
              <FormInput control={control} name="email" label={t("email")} error={errors.email?.message} keyboardType="email-address" />
              <FormInput control={control} name="password" label={t("password")} error={errors.password?.message} secureTextEntry />
              {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <Pressable accessibilityRole="button" disabled={submitting} style={styles.button} onPress={() => void submit()}>
                <Text style={styles.buttonText}>{submitting ? t("loading") : registering ? t("createAccount") : t("signIn")}</Text>
              </Pressable>
              <Pressable style={styles.switch} onPress={() => { setError(null); setRegistering(!registering); }}>
                <Text style={styles.switchText}>{registering ? t("switchToLogin") : t("switchToRegister")}</Text>
              </Pressable>
              {!registering && (
                <Pressable style={styles.secondaryLink} onPress={() => router.push("/forgot-password")}>
                  <Text style={styles.secondaryLinkText}>Forgot your password?</Text>
                </Pressable>
              )}
              <Pressable style={styles.secondaryLink} onPress={() => router.push("/privacy")}>
                <Text style={styles.secondaryLinkText}>{t("privacy")}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <PageStickyHeader
        scrollY={scrollY}
        title={registering ? t("createAccount") : t("signIn")}
        showBrandMark
      />
    </SafeAreaView>
  );
}

function FormInput({
  control,
  name,
  label,
  error,
  keyboardType,
  secureTextEntry,
}: {
  control: ReturnType<typeof useForm<FormFields>>["control"];
  name: keyof FormFields;
  label: string;
  error?: string;
  keyboardType?: "default" | "email-address";
  secureTextEntry?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Controller
        control={control}
        name={name}
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            accessibilityLabel={label}
            autoCapitalize={name === "email" ? "none" : "words"}
            autoComplete={name === "email" ? "email" : name === "password" ? "password" : "name"}
            keyboardType={keyboardType ?? "default"}
            secureTextEntry={secureTextEntry}
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
            style={styles.input}
          />
        )}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 24 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  form: { flex: 1, justifyContent: "center" },
  card: { width: "100%" },
  cardLarge: {
    alignSelf: "center",
    maxWidth: 460,
    backgroundColor: colors.parchmentCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    paddingHorizontal: 28,
    paddingVertical: 28,
  },
  field: { marginBottom: 16 },
  label: { color: colors.ink, fontWeight: "700", marginBottom: 6 },
  input: { height: 52, borderRadius: 14, backgroundColor: colors.parchmentCard, borderWidth: 1, borderColor: colors.parchmentBorder, paddingHorizontal: 14, color: colors.ink },
  error: { color: colors.terracotta, marginTop: 6 },
  button: { height: 54, borderRadius: 15, backgroundColor: colors.forest, alignItems: "center", justifyContent: "center", marginTop: 8 },
  buttonText: { color: colors.parchmentCard, fontWeight: "800", fontSize: 16 },
  switch: { alignItems: "center", padding: 18 },
  switchText: { color: colors.forest, fontWeight: "700" },
  secondaryLink: { alignItems: "center", paddingVertical: 6 },
  secondaryLinkText: { color: colors.inkMuted, fontWeight: "700", fontSize: 13 },
});
