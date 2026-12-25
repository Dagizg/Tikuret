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

// Class added to the content wrapper of every vertical ScrollView on web, so
// the global styles above can center the page column. See the effect below.
const PAGE_COLUMN_CLASS = "tikuret-page-column";

function isVerticalScroller(element: HTMLElement) {
  const { overflowY } = window.getComputedStyle(element);
  return overflowY === "auto" || overflowY === "scroll";
}

function markPageColumns(root: Element) {
  const elements: HTMLElement[] =
    root.tagName === "DIV"
      ? [root as HTMLElement, ...root.querySelectorAll<HTMLElement>("div")]
      : [...root.querySelectorAll<HTMLElement>("div")];
  for (const element of elements) {
    const parent = element.parentElement;
    // The ScrollView content wrapper is the first child of the scroller.
    if (!parent || parent.firstElementChild !== element) continue;
    if (!isVerticalScroller(parent)) continue;
    element.classList.add(PAGE_COLUMN_CLASS);
  }
}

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
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      // Only the content wrapper of a vertical ScrollView changes here, so the
      // page frame and the scrollbar stay the same.
      style.textContent = `
        @media (min-width: 768px) and (max-width: 1023px) {
          .${PAGE_COLUMN_CLASS} {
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
          .${PAGE_COLUMN_CLASS} {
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
    }
    // react-native-web shortens its class names in production builds (a class
    // becomes "r-1x2y3z" instead of "r-WebkitOverflowScrolling-..."), so a class
    // selector cannot find the scroll content. Mark the content wrappers first.
    markPageColumns(document.body);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            markPageColumns(node as Element);
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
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
