import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { changeAppLanguage, type AppLanguage } from "../services/language";

const LANGUAGES: Array<{ value: AppLanguage; label: string }> = [
  { value: "am", label: "አማ" },
  { value: "en", label: "EN" },
];

type Props = {
  /** "light" sits on a light header, "dark" sits on the forest header. */
  tone?: "light" | "dark";
};

export function LanguageToggle({ tone = "light" }: Props) {
  const { i18n, t } = useTranslation();
  const current: AppLanguage = i18n.language === "en" ? "en" : "am";
  const isLight = tone === "light";

  return (
    <View
      style={[
        styles.group,
        { borderColor: isLight ? colors.parchmentBorder : colors.forestLight },
      ]}
    >
      {LANGUAGES.map((language) => {
        const selected = current === language.value;
        return (
          <Pressable
            key={language.value}
            accessibilityRole="button"
            accessibilityLabel={t("language")}
            accessibilityState={{ selected }}
            onPress={() => void changeAppLanguage(language.value)}
            style={[
              styles.item,
              selected && {
                backgroundColor: isLight ? colors.forest : colors.forestLight,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                {
                  color: selected
                    ? colors.parchmentCard
                    : isLight
                      ? colors.inkMuted
                      : colors.parchmentCard,
                  opacity: selected ? 1 : 0.8,
                },
              ]}
            >
              {language.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 10,
    overflow: "hidden",
  },
  item: {
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  label: { fontSize: 11, fontWeight: "800", letterSpacing: 0.4 },
});
