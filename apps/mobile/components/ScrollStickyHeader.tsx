import { Animated, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@tikuret/design-tokens";

type ScrollStickyHeaderProps = {
  title: string;
  visible: boolean;
  opacity: Animated.AnimatedInterpolation<number>;
};

export function ScrollStickyHeader({
  title,
  visible,
  opacity,
}: ScrollStickyHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <Animated.View
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
      pointerEvents={visible ? "auto" : "none"}
      style={[
        styles.header,
        {
          height: 56 + insets.top,
          paddingTop: insets.top,
          opacity,
        },
      ]}
    >
      <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    justifyContent: "center",
    paddingHorizontal: 18,
    backgroundColor: colors.supportingNeutral,
    borderBottomWidth: 1,
    borderBottomColor: colors.parchmentBorder,
    zIndex: 2,
    elevation: 3,
  },
  title: {
    color: colors.forest,
    fontSize: 16,
    fontWeight: "800",
  },
});
