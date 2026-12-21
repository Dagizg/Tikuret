import i18next from "i18next";
import { useEffect } from "react";
import { router } from "expo-router";
import { hasSession } from "../services/api";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";

export default function LanguageScreen() {
  const { t } = useTranslation();
  useEffect(() => {
    hasSession().then((authenticated) => {
      if (authenticated) router.replace("/(tabs)");
    });
  }, []);
  const select = (locale: "am" | "en") => {
    void i18next.changeLanguage(locale);
    router.replace("/onboarding");
  };
  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.title}>{t("chooseLanguage")}</Text>
      <View style={styles.options}>
        <Pressable style={styles.option} onPress={() => select("am")}><Text style={styles.optionText}>አማርኛ</Text><Text style={styles.sub}>Amharic</Text><Text style={styles.arrow}>→</Text></Pressable>
        <Pressable style={styles.option} onPress={() => select("en")}><Text style={styles.optionText}>English</Text><Text style={styles.sub}>እንግሊዝኛ</Text><Text style={styles.arrow}>→</Text></Pressable>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral, padding: 24, justifyContent: "center" },
  title: { textAlign: "center", color: colors.forest, fontSize: 28, lineHeight: 38, fontWeight: "800", marginBottom: 32 },
  options: { gap: 16 },
  option: { backgroundColor: colors.parchmentCard, borderRadius: 22, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 20 },
  optionText: { fontSize: 20, color: colors.forest, fontWeight: "800" },
  sub: { color: colors.inkMuted, marginTop: 4 },
  arrow: { position: "absolute", right: 20, top: 24, fontSize: 20, color: colors.terracotta },
});
