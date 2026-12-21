import { useEffect } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { handOffSessionToCms } from "../services/api";

export default function AdminRedirectScreen() {
  const { t } = useTranslation();

  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.replace(handOffSessionToCms());
    }
  }, []);

  if (Platform.OS !== "web") return <Redirect href="/(tabs)" />;

  return (
    <View style={styles.state}>
      <Text style={styles.text}>{t("loading")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  state: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.supportingNeutral },
  text: { color: colors.forest, fontSize: 16, fontWeight: "700" },
});
