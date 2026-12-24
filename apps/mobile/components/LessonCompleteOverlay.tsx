import { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";

type Props = {
  visible: boolean;
  onDone: () => void;
};

type StarSpec = {
  x: number;
  y: number;
  size: number;
  delay: number;
  color: string;
  rotation: number;
};

const STAR_PATH =
  "M12 1.8l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.7l-6.2 3.2 1.2-6.9-5-4.9 6.9-1z";

// Bright star colours, chosen to stand out against the light overlay.
const STAR_COLORS = {
  orange: "#FF8A00",
  red: "#E5383B",
  turquoise: "#08BBB3",
  blue: "#2F80ED",
  purple: "#7B2FF2",
  pink: "#FF3D9A",
  amber: "#FFC400",
};

const STARS: StarSpec[] = [
  { x: 16, y: 24, size: 34, delay: 300, color: STAR_COLORS.amber, rotation: -18 },
  { x: 192, y: 18, size: 42, delay: 420, color: STAR_COLORS.turquoise, rotation: 16 },
  { x: 22, y: 130, size: 24, delay: 540, color: STAR_COLORS.blue, rotation: 10 },
  { x: 206, y: 124, size: 30, delay: 660, color: STAR_COLORS.orange, rotation: -12 },
  { x: 54, y: 196, size: 28, delay: 780, color: STAR_COLORS.pink, rotation: 22 },
  { x: 178, y: 194, size: 22, delay: 900, color: STAR_COLORS.purple, rotation: -8 },
  { x: 108, y: 4, size: 20, delay: 1020, color: STAR_COLORS.red, rotation: 8 },
];

export function LessonCompleteOverlay({ visible, onDone }: Props) {
  const { t } = useTranslation();
  const useNativeDriver = Platform.OS !== "web";
  const backdrop = useRef(new Animated.Value(0)).current;
  const badgeScale = useRef(new Animated.Value(0)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0.5)).current;
  const ringOpacity = useRef(new Animated.Value(0.7)).current;
  const checkScale = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslate = useRef(new Animated.Value(14)).current;
  const starValues = useMemo(
    () => STARS.map(() => new Animated.Value(0)),
    [],
  );
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };

  useEffect(() => {
    if (!visible) return;
    finished.current = false;
    backdrop.setValue(0);
    badgeScale.setValue(0);
    badgeOpacity.setValue(0);
    ringScale.setValue(0.5);
    ringOpacity.setValue(0.7);
    checkScale.setValue(0);
    textOpacity.setValue(0);
    textTranslate.setValue(14);
    for (const value of starValues) value.setValue(0);

    const animations: Animated.CompositeAnimation[] = [
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver,
      }),
      Animated.parallel([
        Animated.spring(badgeScale, {
          toValue: 1,
          friction: 5,
          tension: 90,
          delay: 80,
          useNativeDriver,
        }),
        Animated.timing(badgeOpacity, {
          toValue: 1,
          duration: 180,
          delay: 80,
          useNativeDriver,
        }),
      ]),
      Animated.parallel([
        Animated.timing(ringScale, {
          toValue: 2.1,
          duration: 700,
          delay: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver,
        }),
        Animated.timing(ringOpacity, {
          toValue: 0,
          duration: 700,
          delay: 140,
          useNativeDriver,
        }),
      ]),
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 4,
        tension: 120,
        delay: 300,
        useNativeDriver,
      }),
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 300,
          delay: 520,
          useNativeDriver,
        }),
        Animated.timing(textTranslate, {
          toValue: 0,
          duration: 340,
          delay: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver,
        }),
      ]),
    ];
    for (let i = 0; i < STARS.length; i += 1) {
      animations.push(
        Animated.sequence([
          Animated.delay(STARS[i].delay),
          Animated.spring(starValues[i], {
            toValue: 1,
            friction: 3.5,
            tension: 140,
            useNativeDriver,
          }),
          Animated.timing(starValues[i], {
            toValue: 0.92,
            duration: 260,
            useNativeDriver,
          }),
          Animated.spring(starValues[i], {
            toValue: 1,
            friction: 4,
            tension: 100,
            useNativeDriver,
          }),
        ]),
      );
    }

    const sequence = Animated.parallel(animations);
    sequence.start();
    const timer = setTimeout(finish, 2800);
    return () => {
      clearTimeout(timer);
      sequence.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, { opacity: backdrop }]}>
      <Pressable
        style={styles.pressArea}
        accessibilityRole="button"
        accessibilityLabel={t("lessonCompleteTitle")}
        onPress={finish}
      >
        <View style={styles.stage}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ring,
              {
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.badge,
              {
                opacity: badgeOpacity,
                transform: [{ scale: badgeScale }],
              },
            ]}
          >
            <Svg width={108} height={108} viewBox="0 0 108 108">
              <Circle cx={54} cy={54} r={52} fill={colors.forest} />
              <Circle
                cx={54}
                cy={54}
                r={44}
                fill="none"
                stroke={colors.antiqueGold}
                strokeWidth={2}
                strokeDasharray="4 5"
              />
            </Svg>
            <Animated.View
              style={[styles.checkWrap, { transform: [{ scale: checkScale }] }]}
            >
              <Svg width={52} height={52} viewBox="0 0 52 52">
                <Path
                  d="M10 27.5 L21.5 39 L42 15"
                  fill="none"
                  stroke={colors.parchmentCard}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Animated.View>
          </Animated.View>

          {STARS.map((star, index) => {
            const value = starValues[index];
            const rotate = value.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", `${star.rotation}deg`],
            });
            const scale = value.interpolate({
              inputRange: [0, 0.8, 1],
              outputRange: [0, 1.28, 1],
            });
            return (
              <Animated.View
                key={index}
                pointerEvents="none"
                style={[
                  styles.star,
                  {
                    left: star.x,
                    top: star.y,
                    width: star.size,
                    height: star.size,
                    opacity: value,
                    transform: [{ scale }, { rotate }],
                  },
                ]}
              >
                <Svg width="100%" height="100%" viewBox="0 0 24 24">
                  <Path d={STAR_PATH} fill={star.color} />
                </Svg>
              </Animated.View>
            );
          })}
        </View>

        <Animated.View
          style={{
            opacity: textOpacity,
            transform: [{ translateY: textTranslate }],
            alignItems: "center",
          }}
        >
          <Text style={styles.title}>{t("lessonCompleteTitle")}</Text>
          <Text style={styles.body}>{t("lessonCompleteBody")}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.parchment,
    zIndex: 50,
    elevation: 12,
  },
  pressArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  stage: {
    width: 240,
    height: 230,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  ring: {
    position: "absolute",
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    borderColor: colors.antiqueGold,
  },
  badge: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.forest,
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  checkWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  star: {
    position: "absolute",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.forest,
    textAlign: "center",
    marginBottom: 8,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkMuted,
    textAlign: "center",
    maxWidth: 280,
  },
});
