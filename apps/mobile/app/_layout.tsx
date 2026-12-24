import { useEffect } from "react";
import { AppState, Platform, View } from "react-native";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { I18nextProvider } from "react-i18next";
import { hasSession, subscribeSessionEnded, syncOfflineChanges } from "../services/api";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import am from "../locales/am.json";
import en from "../locales/en.json";
import { colors } from "@tikuret/design-tokens";
import { useResponsive } from "../hooks/useResponsive";
import { WebSidebar } from "../components/WebSidebar";
import { WEB_PAGE_MAX_WIDTH, WEB_PAGE_PADDING } from "../components/webLayoutMetrics";
import { loadSavedLanguage, savedLanguage } from "../services/language";

i18next.use(initReactI18next).init({
  compatibilityJSON: "v4",
  resources: { am: { translation: am }, en: { translation: en } },
  lng: savedLanguage() ?? "am",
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
  const { size, isWeb } = useResponsive();
  const pathname = usePathname();
  const isLoginPage = pathname.includes("account");
  const showSidebar = isWeb && size !== "mobile" && !isLoginPage;
  const expanded = size === "desktop";

  useEffect(() => {
    void loadSavedLanguage()
      .then((language) => {
        if (language && language !== i18next.language) {
          void i18next.changeLanguage(language);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void syncOfflineChanges().catch(() => undefined);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncOfflineChanges().catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const styleId = "tikuret-web-scroll";
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    // react-native-web renders every ScrollView as a div with the
    // "WebkitOverflowScrolling" class. The content wrapper is its first child.
    // Only the content wrapper changes here, so the page frame and the
    // scrollbar stay the same.
    style.textContent = `
      @media (min-width: 768px) and (max-width: 1023px) {
        div[class*="r-WebkitOverflowScrolling"] > div {
          width: 100% !important;
          max-width: ${WEB_PAGE_MAX_WIDTH.tablet}px !important;
          margin-left: auto !important;
          margin-right: auto !important;
          padding-left: ${WEB_PAGE_PADDING.tablet}px !important;
          padding-right: ${WEB_PAGE_PADDING.tablet}px !important;
          box-sizing: border-box !important;
        }
      }
      @media (min-width: 1024px) {
        div[class*="r-WebkitOverflowScrolling"] > div {
          width: 100% !important;
          max-width: ${WEB_PAGE_MAX_WIDTH.desktop}px !important;
          margin-left: auto !important;
          margin-right: auto !important;
          padding-left: ${WEB_PAGE_PADDING.desktop}px !important;
          padding-right: ${WEB_PAGE_PADDING.desktop}px !important;
          box-sizing: border-box !important;
        }
      }
    `;
    document.head.appendChild(style);
    return () => {
      const existing = document.getElementById(styleId);
      if (existing) existing.remove();
    };
  }, []);

  return (
    <I18nextProvider i18n={i18next}>
      <StatusBar style="dark" />
      <WebAuthGuard />
      <View
        style={{
          flex: 1,
          flexDirection: isWeb && size !== "mobile" ? "row" : "column",
          backgroundColor: colors.supportingNeutral,
        }}
      >
        {showSidebar && <WebSidebar expanded={expanded} />}
        <View style={{ flex: 1, alignItems: "center", backgroundColor: colors.supportingNeutral, overflow: "hidden" }}>
          <View
            style={{
              flex: 1,
              width: "100%",
              overflow: "visible",
            }}
          >
            <Stack screenOptions={{ headerShown: false }} />
          </View>
        </View>
      </View>
    </I18nextProvider>
  );
}
