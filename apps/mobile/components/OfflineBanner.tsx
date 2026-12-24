import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { useOfflineStatus } from "../hooks/useOfflineStatus";

export function OfflineBanner() {
  const { t } = useTranslation();
  const offline = useOfflineStatus();
  if (!offline) return null;
  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <Text style={styles.text}>{t("offline")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.terracottaMuted,
    borderColor: colors.terracottaBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  text: { color: colors.terracotta, fontWeight: "700", fontSize: 12 },
});
