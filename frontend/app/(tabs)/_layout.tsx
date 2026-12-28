import { Tabs } from "expo-router";
import { useSettings } from "@/src/settings";
import { NativeTabs } from "expo-router/native-tabs";
import { Platform } from "react-native";
import { Compass, Guitar, House, MusicNotes, Trophy } from "phosphor-react-native";

import { usesNativeTabs } from "@/src/navigation";
import { AppTabBar } from "@/src/components/AppTabBar";
import { fonts, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";
import { Onboarding } from "@/src/help/Onboarding";

export default function TabsLayout() {
  const { colors } = useTheme();
  useSettings(); // re-render the tab titles when the language changes

  if (usesNativeTabs) {
    return (
      <>
      <NativeTabs tintColor={colors.brandText}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon sf="house.fill" />
          <NativeTabs.Trigger.Label>{tr("Accueil")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="manche">
          <NativeTabs.Trigger.Icon sf="safari.fill" />
          <NativeTabs.Trigger.Label>{tr("Explorer")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="doigte">
          <NativeTabs.Trigger.Icon sf="music.note" />
          <NativeTabs.Trigger.Label>{tr("S’exercer")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="improviser">
          <NativeTabs.Trigger.Icon sf="guitars.fill" />
          <NativeTabs.Trigger.Label>{tr("Improviser")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="ear">
          <NativeTabs.Trigger.Icon sf="trophy.fill" />
          <NativeTabs.Trigger.Label>{tr("Défis")}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <Onboarding />
      </>
    );
  }

  return (
    <>
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandText,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surfaceSecondary,
          borderTopColor: colors.border,
          ...(Platform.OS === "web" ? { height: 64 } : {}),
        },
        tabBarItemStyle: { alignSelf: "center" },
        tabBarLabelStyle: { fontFamily: fonts.display, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: tr("Accueil"),
          tabBarButtonTestID: "tab-home",
          tabBarIcon: ({ color, focused }) => <House color={color as string} size={24} weight={focused ? "fill" : "regular"} />,
        }}
      />
      {/* Explorer · S’exercer · Improviser · Défis; the route names stay as they were. Réglages: the Accueil’s gear (FS-87). */}
      <Tabs.Screen
        name="manche"
        options={{
          title: tr("Explorer"),
          tabBarButtonTestID: "tab-explore",
          tabBarIcon: ({ color, focused }) => <Compass color={color as string} size={24} weight={focused ? "fill" : "regular"} />,
        }}
      />
      <Tabs.Screen
        name="doigte"
        options={{
          title: tr("S’exercer"),
          tabBarButtonTestID: "tab-learn",
          tabBarIcon: ({ color, focused }) => <MusicNotes color={color as string} size={24} weight={focused ? "fill" : "regular"} />,
        }}
      />
      <Tabs.Screen
        name="improviser"
        options={{
          title: tr("Improviser"),
          tabBarButtonTestID: "tab-improviser",
          tabBarIcon: ({ color, focused }) => <Guitar color={color as string} size={24} weight={focused ? "fill" : "regular"} />,
        }}
      />
      <Tabs.Screen
        name="ear"
        options={{
          title: tr("Défis"),
          tabBarButtonTestID: "tab-defis",
          tabBarIcon: ({ color, focused }) => <Trophy color={color as string} size={24} weight={focused ? "fill" : "regular"} />,
        }}
      />

    </Tabs>
    {/* The welcome screens (aide), the first time. */}
    <Onboarding />
    </>
  );
}
