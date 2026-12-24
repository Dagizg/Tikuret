import { Animated, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@tikuret/design-tokens";
import { useResponsive } from "../hooks/useResponsive";
import { TikuretLogo } from "./TikuretLogo";
import { WEB_PAGE_MAX_WIDTH, WEB_PAGE_PADDING } from "./webLayoutMetrics";
import {
  STICKY_HEADER_BOTTOM_PADDING,
  STICKY_HEADER_ROW_HEIGHT,
  STICKY_HEADER_SCROLL_DISTANCE,
  STICKY_HEADER_SPACER_HEIGHT,
  STICKY_HEADER_TOP_PADDING,
} from "./stickyHeaderMetrics";

export const HOME_HEADER_SCROLL_DISTANCE = STICKY_HEADER_SCROLL_DISTANCE;
const HEADER_TOP_PADDING = STICKY_HEADER_TOP_PADDING;
const HEADER_BOTTOM_PADDING = STICKY_HEADER_BOTTOM_PADDING;
const BRAND_ROW_HEIGHT = STICKY_HEADER_ROW_HEIGHT;
export const HOME_HEADER_SPACER_HEIGHT = STICKY_HEADER_SPACER_HEIGHT;

type HomeStickyHeaderProps = {
  scrollY: Animated.Value;
  title: string;
  subtitle: string;
};

export function HomeStickyHeader({
  scrollY,
  title,
  subtitle,
}: HomeStickyHeaderProps) {
  const insets = useSafeAreaInsets();
  const { isWeb, isTablet, isDesktop, isLargeScreen } = useResponsive();
  const isWebLarge = isWeb && (isTablet || isDesktop);
  const headerBackgroundColor = isWebLarge ? colors.parchmentCard : colors.forest;
  const headerTextColor = isWebLarge ? colors.forest : colors.parchmentCard;
  const largeRowStyle = isWebLarge
    ? {
        width: "100%" as const,
        maxWidth: isDesktop ? WEB_PAGE_MAX_WIDTH.desktop : WEB_PAGE_MAX_WIDTH.tablet,
        alignSelf: "center" as const,
        paddingHorizontal: isDesktop ? WEB_PAGE_PADDING.desktop : WEB_PAGE_PADDING.tablet,
      }
    : null;
  const translateY = scrollY.interpolate({
    inputRange: [0, HOME_HEADER_SCROLL_DISTANCE],
    outputRange: [0, -HOME_HEADER_SCROLL_DISTANCE],
    extrapolate: "clamp",
  });
  const borderOpacity = scrollY.interpolate({
    inputRange: [
      HOME_HEADER_SCROLL_DISTANCE - 2,
      HOME_HEADER_SCROLL_DISTANCE + 4,
    ],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const shadowProgress = scrollY.interpolate({
    inputRange: [
      HOME_HEADER_SCROLL_DISTANCE - 2,
      HOME_HEADER_SCROLL_DISTANCE + 4,
    ],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const shadowOpacity = shadowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.12],
  });
  const elevation = shadowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 4],
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.header,
        {
          paddingTop: insets.top + HEADER_TOP_PADDING,
          transform: [{ translateY }],
          shadowOpacity,
          elevation,
          backgroundColor: headerBackgroundColor,
        },
      ]}
    >
      <StatusBar style={isWebLarge ? "dark" : "light"} />
      <View style={[styles.brandRow, largeRowStyle]}>
        {!isLargeScreen && (
          <View style={styles.brandMark}>
            <TikuretLogo
              width={34}
              height={34}
              color={colors.forest}
              symbolOnly
            />
          </View>
        )}
        <View style={styles.brandCopy}>
          <Text accessibilityRole="header" style={[styles.brand, { color: headerTextColor }]}>
            {title}
          </Text>
          <Text numberOfLines={1} style={[styles.brandSub, { color: headerTextColor }]}>
            {subtitle}
          </Text>
        </View>
      </View>
      <Animated.View
        pointerEvents="none"
        style={[styles.border, { opacity: borderOpacity, backgroundColor: isWebLarge ? colors.forestMuted : colors.forestLight }]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 20,
    paddingBottom: HEADER_BOTTOM_PADDING,
    backgroundColor: colors.forest,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
  },
  brandRow: {
    height: BRAND_ROW_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.parchmentCard,
    alignItems: "center",
    justifyContent: "center",
  },
  brandCopy: { flex: 1, minWidth: 0 },
  brand: { color: colors.parchmentCard, fontSize: 17, fontWeight: "800" },
  brandSub: {
    color: colors.parchmentCard,
    opacity: 0.75,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginTop: 2,
  },
  border: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.forestLight,
  },
});
