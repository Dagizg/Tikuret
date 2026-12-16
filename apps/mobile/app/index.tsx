import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { hasSession } from "../services/api";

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
        <ActivityIndicator color={colors.forest} />
      </View>
    );
  }
  return <Redirect href={destination} />;
}

const styles = StyleSheet.create({
  state: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.supportingNeutral },
  error: { color: colors.terracotta, textAlign: "center" },
});
