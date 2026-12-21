import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";
import { Redirect } from "expo-router";
import { ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { TikuretLogo } from "../components/TikuretLogo";
import LottieView from "lottie-react-native";
import { apiRequest, handOffSessionToCms, hasSession } from "../services/api";

export default function Entry() {
  const { t } = useTranslation();
  const [destination, setDestination] = useState<"/(tabs)" | "/welcome" | "/account" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.9)).current;
  const useNativeDriver = Platform.OS !== "web";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 40,
        useNativeDriver,
      }),
    ]).start();
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(logoScale, {
          toValue: 1.04,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
      ]),
    );
    const timer = setTimeout(() => pulse.start(), 700);
    return () => {
      clearTimeout(timer);
      pulse.stop();
    };
  }, [logoOpacity, logoScale, useNativeDriver]);

  useEffect(() => {
    let active = true;
    hasSession()
      .then(async (authenticated) => {
        if (!active) return;
        if (authenticated && Platform.OS === "web") {
          try {
            const me = await apiRequest<{ canAccessAdmin?: boolean }>("/api/v1/users/me");
            if (me.canAccessAdmin) {
              window.location.replace(handOffSessionToCms());
              return;
            }
          } catch {
            // If the profile cannot be loaded, keep the normal learner session.
          }
        }
        if (active) {
          if (authenticated) setDestination("/(tabs)");
          else setDestination(Platform.OS === "web" ? "/account" : "/welcome");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : t("errorGeneric"));
        }
      });
    return () => {
      active = false;
    };
  }, [t]);

  if (error) {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
      </View>
    );
  }
  if (!destination) {
    return (
      <View style={styles.state}>
        <LottieView
          source={require("../assets/splash-animation.json")}
          autoPlay
          loop={false}
          style={styles.lottie}
        />
        <Animated.View style={[styles.logo, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
          <TikuretLogo width={112} height={112} color={colors.parchmentCard} symbolOnly />
        </Animated.View>
        <Text style={styles.brand}>Tikuret · ትኩረት</Text>
        <ActivityIndicator color={colors.forest} />
      </View>
    );
  }
  return <Redirect href={destination} />;
}

const styles = StyleSheet.create({
  state: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24, backgroundColor: colors.forest },
  lottie: { position: "absolute", width: 280, height: 280 },
  logo: { zIndex: 2 },
  brand: { color: colors.parchmentCard, fontSize: 22, fontWeight: "800" },
  error: { color: colors.terracotta, textAlign: "center" },
});
