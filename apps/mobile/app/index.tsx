import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { hasSession } from "../services/api";
import { TikuretLogo } from "../components/TikuretLogo";

export default function Entry() {
  const { t } = useTranslation();
  const [destination, setDestination] = useState<"/(tabs)" | "/welcome" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    hasSession()
      .then((authenticated) => {
        if (active) setDestination(authenticated ? "/(tabs)" : "/welcome");
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
        }
      });
    return () => {
      active = false;
    };
  }, [t]);

  if (error) {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      </View>
    );
  }
  if (!destination) {
    return (
      <View style={styles.state}>
        <TikuretLogo width={112} height={112} color={colors.parchmentCard} symbolOnly />
        <Text style={styles.brand}>Tikuret · ትኩረት</Text>
        <ActivityIndicator color={colors.forest} />
      </View>
    );
  }
  return <Redirect href={destination} />;
}

const styles = StyleSheet.create({
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24, backgroundColor: colors.forest },
  brand: { color: colors.parchmentCard, fontSize: 22, fontWeight: "800" },
  error: { color: colors.terracotta, textAlign: "center" },
});
