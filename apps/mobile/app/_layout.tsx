import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { I18nextProvider } from "react-i18next";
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

export default function RootLayout() {
  return (
    <I18nextProvider i18n={i18next}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </I18nextProvider>
  );
}
