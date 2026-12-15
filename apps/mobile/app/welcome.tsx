import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@tikuret/design-tokens";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { TikuretLogo } from "../components/TikuretLogo";

export default function WelcomeScreen() {
  const { t } = useTranslation();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.illustration}>
        <View style={styles.logoCard}>
          <TikuretLogo width={230} height={230} color={colors.forest} />
        </View>
      </View>
      <View style={styles.copy}>
        <Text style={styles.brand}>Tikuret · ትኩረት</Text>
        <SabaeanDivider />
        <Text style={styles.title}>{t("welcomeTitle")}</Text>
        <Text style={styles.subtitle}>{t("welcomeSubtitle")}</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={() => router.replace("/language")}
        >
          <Text style={styles.buttonText}>{t("continue")}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  illustration: {
    height: "40%",
    alignItems: "center",
    justifyContent: "center",
  },
  logoCard: {
    width: 250,
    height: 250,
    borderRadius: 30,
    backgroundColor: colors.parchmentCard,
    borderWidth: 1,
    borderColor: colors.parchmentBorder,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  copy: {
    flex: 1,
    backgroundColor: colors.parchmentCard,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: colors.parchmentBorder,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  brand: { color: colors.terracotta, fontWeight: "700", marginBottom: 8 },
  title: {
    color: colors.forest,
    fontSize: 32,
    lineHeight: 41,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.inkMuted,
    fontSize: 17,
    lineHeight: 26,
    marginTop: 12,
  },
  button: {
    marginTop: "auto",
    marginBottom: 28,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: colors.parchmentCard, fontSize: 17, fontWeight: "800" },
});
