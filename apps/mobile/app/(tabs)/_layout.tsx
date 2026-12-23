import { Platform } from "react-native";
import { useWindowDimensions } from "react-native";
import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { TabIcon } from "../../components/TabIcon";

export default function TabsLayout() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isWebLarge = Platform.OS === "web" && width >= 768;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      headerTitle: "ትኩረት · TIKURET",
      headerTitleAlign: "left",
      headerTintColor: colors.forest,
      headerStyle: { backgroundColor: colors.supportingNeutral },
      headerTitleStyle: { color: colors.forest, fontSize: 16, fontWeight: "800" },
      headerShadowVisible: false,
      tabBarActiveTintColor: colors.forest,
      tabBarInactiveTintColor: colors.inkMuted,
      tabBarStyle: isWebLarge
        ? { display: "none" }
        : { height: 72, paddingBottom: 10, paddingTop: 8, backgroundColor: colors.parchmentCard, borderTopColor: colors.parchmentBorder },
      tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
    }}>
      <Tabs.Screen name="index" options={{ title: t("home"), tabBarIcon: ({ color, size }) => <TabIcon name="home" color={color} size={size} /> }} />
      <Tabs.Screen name="learn" options={{ title: t("learn"), tabBarIcon: ({ color, size }) => <TabIcon name="learn" color={color} size={size} /> }} />
      <Tabs.Screen name="focus" options={{ title: t("focus"), tabBarIcon: ({ color, size }) => <TabIcon name="focus" color={color} size={size} /> }} />
      <Tabs.Screen name="progress" options={{ title: t("progress"), tabBarIcon: ({ color, size }) => <TabIcon name="progress" color={color} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: t("profile"), tabBarIcon: ({ color, size }) => <TabIcon name="profile" color={color} size={size} /> }} />
    </Tabs>
  );
}
