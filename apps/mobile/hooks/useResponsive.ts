import { Platform, useWindowDimensions } from "react-native";

export const BREAKPOINTS = {
  tablet: 768,
  desktop: 1024,
} as const;

export type WebLayoutSize = "mobile" | "tablet" | "desktop";

export function useResponsive() {
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === "web";

  let size: WebLayoutSize = "mobile";
  if (isWeb) {
    if (width >= BREAKPOINTS.desktop) size = "desktop";
    else if (width >= BREAKPOINTS.tablet) size = "tablet";
  }

  return {
    width,
    isWeb,
    isTablet: size === "tablet",
    isDesktop: size === "desktop",
    isLargeScreen: size !== "mobile",
    size,
  };
}