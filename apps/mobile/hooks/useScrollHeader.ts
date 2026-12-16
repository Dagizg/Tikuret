import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigation } from "expo-router";
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

const HEADER_FADE_DISTANCE = 150;

export function useScrollHeader() {
  const navigation = useNavigation();
  const isHeaderVisible = useRef(false);
  const [headerVisible, setHeaderVisible] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_FADE_DISTANCE],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = event.nativeEvent.contentOffset.y;
      scrollY.setValue(offsetY);
      const shouldShowHeader = offsetY > HEADER_FADE_DISTANCE;
      if (isHeaderVisible.current === shouldShowHeader) return;

      isHeaderVisible.current = shouldShowHeader;
      setHeaderVisible(shouldShowHeader);
    },
    [scrollY],
  );

  return { onScroll, headerVisible, headerOpacity };
}
