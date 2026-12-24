import type { ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@tikuret/design-tokens";
import { useResponsive } from "../hooks/useResponsive";
import { TikuretLogo } from "./TikuretLogo";
import { LanguageToggle } from "./LanguageToggle";
import { WEB_PAGE_MAX_WIDTH, WEB_PAGE_PADDING } from "./webLayoutMetrics";
import {
  STICKY_HEADER_BOTTOM_PADDING,
  STICKY_HEADER_ROW_HEIGHT,
  STICKY_HEADER_SCROLL_DISTANCE,
  STICKY_HEADER_TITLE_SCROLL_DISTANCE,
  STICKY_HEADER_TOP_PADDING,
} from "./stickyHeaderMetrics";

type PageStickyHeaderProps = {
  scrollY: Animated.Value;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  showBrandMark?: boolean;
  titleStartSize?: number;
  titleCompactSize?: number;
  titleScrollRange?: [number, number];
  horizontalPadding?: number;
  opacity?: Animated.AnimatedInterpolation<number> | number;
  visible?: boolean;
  rightAction?: ReactNode;
};

export function PageStickyHeader({
  scrollY,
  title,
  subtitle = "TIKURET · ትኩረት",
  onBack,
  backLabel = "Back",
  showBrandMark,
  titleStartSize = 22,
  titleCompactSize = 17,
  titleScrollRange,
  horizontalPadding = 20,
  opacity = 1,
  visible = true,
  rightAction,
}: PageStickyHeaderProps) {
  const insets = useSafeAreaInsets();
  const { isWeb, isTablet, isDesktop, isLargeScreen } = useResponsive();
  const isWebLarge = isWeb && (isTablet || isDesktop);
  const headerBackgroundColor = isWebLarge ? colors.parchmentCard : colors.forest;
  const headerTextColor = isWebLarge ? colors.forest : colors.parchmentCard;
  const hasBrandMark = showBrandMark ?? (!onBack && !isLargeScreen);
  const largeRowStyle = isWebLarge
    ? {
        width: "100%" as const,
        maxWidth: isDesktop ? WEB_PAGE_MAX_WIDTH.desktop : WEB_PAGE_MAX_WIDTH.tablet,
        alignSelf: "center" as const,
        // Align the header title with the centered content column.
        paddingHorizontal: isDesktop ? WEB_PAGE_PADDING.desktop : WEB_PAGE_PADDING.tablet,
      }
    : null;
  const translateY = scrollY.interpolate({
    inputRange: [0, STICKY_HEADER_SCROLL_DISTANCE],
    outputRange: [0, -STICKY_HEADER_SCROLL_DISTANCE],
    extrapolate: "clamp",
  });
  const scrollProgress = scrollY.interpolate({
    inputRange: [
      STICKY_HEADER_SCROLL_DISTANCE - 2,
      STICKY_HEADER_SCROLL_DISTANCE + 6,
    ],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const shadowOpacity = scrollProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.12],
  });
  const elevation = scrollProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 4],
  });
  const titleInputRange =
    titleScrollRange ?? [0, STICKY_HEADER_TITLE_SCROLL_DISTANCE];
  const titleFontSize = scrollY.interpolate({
    inputRange: titleInputRange,
    outputRange: [titleStartSize, titleCompactSize],
    extrapolate: "clamp",
  });
  const titleLineHeight = scrollY.interpolate({
    inputRange: titleInputRange,
    outputRange: [titleStartSize + 6, titleCompactSize + 5],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
      pointerEvents={visible ? "box-none" : "none"}
      style={[
        styles.header,
        {
          paddingTop: insets.top + STICKY_HEADER_TOP_PADDING,
          paddingHorizontal: horizontalPadding,
          transform: [{ translateY }],
          opacity,
          shadowOpacity,
          elevation,
          backgroundColor: headerBackgroundColor,
        },
      ]}
    >
      <StatusBar style={isWebLarge ? "dark" : "light"} />
      <View style={[styles.row, largeRowStyle]}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            hitSlop={8}
            onPress={onBack}
                        style={[styles.backButton, { backgroundColor: isWebLarge ? colors.forestMuted : colors.forestLight }]}
          >
            <Text style={[styles.backIcon, { color: headerTextColor }]}>‹</Text>
          </Pressable>
        ) : hasBrandMark ? (
          <View style={styles.brandMark}>
            <TikuretLogo
              width={34}
              height={34}
              color={colors.forest}
              symbolOnly
            />
          </View>
        ) : null}
        <View style={styles.copy}>
          <Animated.Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[
              styles.title,
              { fontSize: titleFontSize, lineHeight: titleLineHeight, color: headerTextColor },
            ]}
          >
            {title}
          </Animated.Text>
          <Text numberOfLines={1} style={[styles.subtitle, { color: headerTextColor }]}>
            {subtitle}
          </Text>
        </View>
        {isWeb ? (
          <View style={styles.rightAction}>
            <LanguageToggle tone={isWebLarge ? "light" : "dark"} />
          </View>
        ) : null}
        {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
      </View>
      <Animated.View
        pointerEvents="none"
        style={[styles.border, { opacity: scrollProgress, backgroundColor: isWebLarge ? colors.forestMuted : colors.forestLight }]}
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
    paddingBottom: STICKY_HEADER_BOTTOM_PADDING,
    backgroundColor: colors.forest,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
  },
  row: {
    height: STICKY_HEADER_ROW_HEIGHT,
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
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.forestLight,
    alignItems: "center",
    justifyContent: "center",
  },
  backIcon: {
    color: colors.parchmentCard,
    fontSize: 38,
    lineHeight: 42,
    marginTop: -4,
  },
  copy: { flex: 1, minWidth: 0, justifyContent: "center" },
  rightAction: { alignItems: "center", justifyContent: "center" },
  title: { color: colors.parchmentCard, fontWeight: "800" },
  subtitle: {
    color: colors.parchmentCard,
    opacity: 0.75,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginTop: 1,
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
