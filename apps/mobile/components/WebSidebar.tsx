import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { colors } from "@tikuret/design-tokens";
import { TabIcon } from "./TabIcon";
import { TikuretLogo } from "./TikuretLogo";
import { useTranslation } from "react-i18next";

type NavItem = {
  key: string;
  labelKey: string;
  icon: "home" | "learn" | "focus" | "progress" | "profile";
  route: string;
};

const NAV_ITEMS: NavItem[] = [
  { key: "home", labelKey: "home", icon: "home", route: "/(tabs)" },
  { key: "learn", labelKey: "learn", icon: "learn", route: "/(tabs)/learn" },
  { key: "focus", labelKey: "focus", icon: "focus", route: "/(tabs)/focus" },
  {
    key: "progress",
    labelKey: "progress",
    icon: "progress",
    route: "/(tabs)/progress",
  },
  {
    key: "profile",
    labelKey: "profile",
    icon: "profile",
    route: "/(tabs)/profile",
  },
];

type Props = {
  expanded: boolean;
};

export function WebSidebar({ expanded }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (route: string) => {
    if (route === "/(tabs)") {
      return pathname === "/" || pathname === "/(tabs)" || pathname === "/index";
    }
    return pathname.includes(route.replace("/(tabs)", ""));
  };

  return (
    <View style={[styles.container, expanded ? styles.expanded : styles.rail]}>
      <View style={styles.brand}>
        <View style={styles.brandMark}>
          <TikuretLogo width={32} height={32} color={colors.parchmentCard} symbolOnly />
        </View>
        {expanded && (
          <Text numberOfLines={1} style={styles.brandName}>
            Tikuret
          </Text>
        )}
      </View>
      <View style={styles.nav}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.route);
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={t(item.labelKey)}
              onPress={() => router.push(item.route as never)}
              style={[styles.item, active && styles.itemActive]}
            >
              <TabIcon
                name={item.icon}
                color={active ? colors.forest : colors.inkMuted}
                size={26}
              />
              {expanded && (
                <Text
                  numberOfLines={1}
                  style={[styles.label, active && styles.labelActive]}
                >
                  {t(item.labelKey)}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: "100%",
    backgroundColor: colors.parchmentCard,
    borderRightWidth: 1,
    borderRightColor: colors.parchmentBorder,
    paddingVertical: 28,
    gap: 12,
  },
  expanded: { width: 300, paddingHorizontal: 16 },
  rail: { width: 104, paddingHorizontal: 12, alignItems: "center" },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 12,
    paddingBottom: 20,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.parchmentBorder,
  },
  brandMark: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  brandLetter: { color: colors.parchmentCard, fontWeight: "800", fontSize: 24 },
  brandName: { color: colors.ink, fontWeight: "800", fontSize: 22 },
  nav: { gap: 6 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "transparent",
  },
  itemActive: {
    backgroundColor: colors.forestMuted,
    borderColor: colors.forest,
  },
  label: {
    color: colors.inkMuted,
    fontWeight: "700",
    fontSize: 16,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  labelActive: { color: colors.forest },
});