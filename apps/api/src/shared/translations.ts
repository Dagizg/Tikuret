export type LocalizedTranslation = {
  locale: string;
  title?: string;
  questionText?: string;
  label?: string;
};

export function translationFor<T extends { locale: string }>(translations: T[], locale: string) {
  const translation = translations.find((item) => item.locale === locale)
    ?? translations.find((item) => item.locale === "am")
    ?? translations[0]
    ?? null;
  return {
    translation,
    contentLocale: translation?.locale ?? null,
    translationFallback: translation !== null && translation.locale !== locale,
  };
}

export const supportedLocales = ["am", "en"] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

export function normalizeLocale(value: string | undefined | null): SupportedLocale {
  return value === "en" ? "en" : "am";
}
