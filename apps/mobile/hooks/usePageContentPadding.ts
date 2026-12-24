import { useResponsive } from "./useResponsive";

// Horizontal padding for the scroll content of a page.
// Medium and large web views already get their left and right padding from
// the centered page column in app/_layout.tsx, so pages add none there.
export function usePageContentPadding(basePadding = 20) {
  const { isWeb, isLargeScreen } = useResponsive();
  return isWeb && isLargeScreen ? 0 : basePadding;
}
