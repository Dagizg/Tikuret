import { useCallback, useRef, useState } from "react";
import { useNavigation } from "expo-router";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

const HEADER_THRESHOLD = 24;

export function useScrollHeader() {
  const navigation = useNavigation();
  const isHeaderVisible = useRef(false);
  const [headerVisible, setHeaderVisible] = useState(false);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const shouldShowHeader = event.nativeEvent.contentOffset.y > HEADER_THRESHOLD;
    if (isHeaderVisible.current === shouldShowHeader) return;

    isHeaderVisible.current = shouldShowHeader;
    setHeaderVisible(shouldShowHeader);
    navigation.setOptions({ headerShown: shouldShowHeader });
  }, [navigation]);

  return { onScroll, headerVisible };
}
