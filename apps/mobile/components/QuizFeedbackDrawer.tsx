import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";

type Props = {
  visible: boolean;
  isCorrect: boolean;
  explanation?: string | null;
  correctAnswer?: string | null;
  busy?: boolean;
  onContinue: () => void;
  // "drawer" slides up from the bottom on phones.
  // "floating" flies in from the top and sits above the question content.
  variant?: "drawer" | "floating";
};

export function QuizFeedbackDrawer({
  visible,
  isCorrect,
  explanation,
  correctAnswer,
  busy,
  onContinue,
  variant = "drawer",
}: Props) {
  const { t } = useTranslation();
  const isFloating = variant === "floating";
  const useNativeDriver = Platform.OS !== "web";
  const startOffset = isFloating ? -40 : 540;
  const translateY = useRef(new Animated.Value(startOffset)).current;
  const backdrop = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (!visible) return;
    translateY.setValue(startOffset);
    backdrop.setValue(0);
    iconScale.setValue(0.6);
    const animation = Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 200,
        useNativeDriver,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver,
      }),
      Animated.spring(iconScale, {
        toValue: 1,
        friction: 4,
        tension: 120,
        delay: 140,
        useNativeDriver,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [visible, translateY, backdrop, iconScale, useNativeDriver, startOffset]);

  if (!visible) return null;

  const title = isCorrect ? t("quizFeedbackAwesome") : t("quizFeedbackCorrection");
  const body = isCorrect
    ? t("quizFeedbackAwesomeBody")
    : t("quizFeedbackCorrectionBody");
  const accent = isCorrect ? colors.success : colors.danger;
  const tint = isCorrect ? colors.successMuted : colors.dangerMuted;
  const tintBorder = isCorrect ? colors.successBorder : colors.dangerBorder;

  return (
    <View
      style={isFloating ? styles.rootFloating : styles.root}
      pointerEvents="box-none"
    >
      {!isFloating && (
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]} />
      )}
      <Animated.View
        style={[
          styles.drawer,
          { backgroundColor: tint, borderColor: tintBorder },
          isFloating && styles.floating,
          { transform: [{ translateY }] },
        ]}
      >
        {!isFloating && <View style={styles.handle} />}
        <View style={styles.headRow}>
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: tint },
            ]}
          >
            <Animated.View style={{ transform: [{ scale: iconScale }] }}>
              <Svg width={34} height={34} viewBox="0 0 36 36">
                {isCorrect ? (
                  <Path
                    d="M7 19 L15 27 L29 10"
                    fill="none"
                    stroke={accent}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <Path
                    d="M11 11 L25 25 M25 11 L11 25"
                    fill="none"
                    stroke={accent}
                    strokeWidth={4}
                    strokeLinecap="round"
                  />
                )}
              </Svg>
            </Animated.View>
          </View>
          <View style={styles.headText}>
            <Text style={[styles.title, { color: accent }]}>{title}</Text>
            <Text style={styles.subtitle}>
              {isCorrect ? t("answerCorrect") : t("answerIncorrect")}
            </Text>
          </View>
        </View>
        <Text style={styles.body}>{body}</Text>
        {!isCorrect && correctAnswer ? (
          <View
            style={[
              styles.correctBox,
              { backgroundColor: colors.successMuted },
            ]}
          >
            <Text style={[styles.correctLabel, { color: colors.success }]}>{t("correctAnswer")}</Text>
            <Text style={[styles.correctText, { color: colors.success }]}>{correctAnswer}</Text>
          </View>
        ) : null}
        {explanation ? (
          <Text style={styles.explanation}>{explanation}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.button, { backgroundColor: accent }, busy && styles.disabled]}
          onPress={onContinue}
        >
          <Text style={styles.buttonText}>
            {busy ? t("loading") : t("continue")}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    elevation: 10,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(22, 22, 20, 0.4)",
  },
  // In-flow card used on medium and large web views. It sits above the
  // question in the scroll content, so the question stays visible.
  rootFloating: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    marginTop: 14,
    zIndex: 4,
  },
  floating: {
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  drawer: {
    backgroundColor: colors.parchmentCard,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 98,
    borderTopWidth: 1,
    borderColor: colors.parchmentBorder,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -4 },
  },
  handle: {
    alignSelf: "center",
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.parchmentBorder,
    marginBottom: 14,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  headText: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.inkMuted,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  body: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 12,
  },
  correctBox: {
    backgroundColor: colors.forestMuted,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  correctLabel: {
    color: colors.forest,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  correctText: {
    color: colors.forest,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
    marginTop: 3,
  },
  explanation: {
    color: colors.inkMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
  },
  button: {
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  buttonText: {
    color: "white",
    fontWeight: "800",
    fontSize: 15,
  },
  disabled: {
    opacity: 0.5,
  },
});
