import i18next from "i18next";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type AppLanguage = "am" | "en";

const LANGUAGE_KEY = "tikuret.language";
const DEFAULT_LANGUAGE: AppLanguage = "am";

function isAppLanguage(value: unknown): value is AppLanguage {
  return value === "am" || value === "en";
}

function readWebLanguage(): AppLanguage | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    return isAppLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

// The language stored on this device, read without waiting on the web so the
// first render already uses it. Returns null when nothing is saved.
export function savedLanguage(): AppLanguage | null {
  if (Platform.OS !== "web") return null;
  return readWebLanguage();
}

export async function loadSavedLanguage(): Promise<AppLanguage | null> {
  if (Platform.OS === "web") return readWebLanguage();
  const saved = await SecureStore.getItemAsync(LANGUAGE_KEY).catch(
    () => null,
  );
  return isAppLanguage(saved) ? saved : null;
}

export async function saveLanguage(language: AppLanguage): Promise<void> {
  if (Platform.OS === "web") {
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // Storage can be blocked; the app still works for this session.
    }
    return;
  }
  await SecureStore.setItemAsync(LANGUAGE_KEY, language).catch(
    () => undefined,
  );
}

// Changes the language for this session and remembers it for the next visit.
export async function changeAppLanguage(language: AppLanguage): Promise<void> {
  await i18next.changeLanguage(language);
  await saveLanguage(language);
}
