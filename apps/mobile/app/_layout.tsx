import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { I18nextProvider } from "react-i18next";
import { hasSession, subscribeSessionEnded, syncOfflineChanges } from "../services/api";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import am from "../locales/am.json";
import en from "../locales/en.json";

i18next.use(initReactI18next).init({
  compatibilityJSON: "v4",
  resources: { am: { translation: am }, en: { translation: en } },
  lng: "am",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

const PUBLIC_WEB_PATHS = new Set(["/account", "/forgot-password", "/verify-email", "/privacy", "/admin"]);

function WebAuthGuard() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS !== "web") return;
    let active = true;
    void hasSession().then((authenticated) => {
      if (!active || authenticated) return;
      if (!PUBLIC_WEB_PATHS.has(pathname)) router.replace("/account");
    }).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname, router]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    return subscribeSessionEnded(() => {
      router.replace("/account");
    });
  }, [router]);

  return null;
}

export default function RootLayout() {
  useEffect(() => {
    void syncOfflineChanges().catch(() => undefined);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncOfflineChanges().catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);

  return (
    <I18nextProvider i18n={i18next}>
      <StatusBar style="dark" />
      <WebAuthGuard />
      <Stack screenOptions={{ headerShown: false }} />
    </I18nextProvider>
  );
}
