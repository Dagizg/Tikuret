import { StyleSheet, View } from "react-native";
import { colors } from "@tikuret/design-tokens";

export function SabaeanDivider() {
  return (
    <View accessible={false} style={styles.container}>
      <View style={styles.line} />
      <View style={styles.diamond}>
        <View style={styles.dot} />
      </View>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  line: { height: StyleSheet.hairlineWidth, flex: 1, backgroundColor: `${colors.forest}55` },
  diamond: { width: 10, height: 10, borderWidth: 1, borderColor: `${colors.forest}80`, transform: [{ rotate: "45deg" }], alignItems: "center", justifyContent: "center" },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.terracotta },
});
