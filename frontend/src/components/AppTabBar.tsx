import React, { useState } from "react";
import { Modal, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { List, X } from "phosphor-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useRouter } from "expo-router";

import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { currentGuard, resetTab } from "@/src/tabNav";
import { tr } from "@/src/i18n";
import { tourRef } from "@/src/help/tourTargets";

/**
 * Width taken by the landscape navigation at the top right: headers keep this much room on their right.
 * 1.117 — a hamburger button (40 + its 4 px frame), the tabs open over the header when it is touched.
 */
export const LANDSCAPE_NAV_W = 36 + 2 * 3 + 2; // 1.119.1: tighter buttons

/**
 * The app's tab bar. Portrait: the usual bar at the bottom (icon + label). Landscape: a compact row of icons at the
 * top right, over the screen, so the whole height is left to the fretboard, the score, the pills and the playback bar.
 */
// Expo Router 58 types its tab bar without `navigation` (it hands `emitter` / `navigateToTab`); some platforms still
// pass a React Navigation one: kept as an optional, typed here.
type LegacyNav = {
  emit?: (e: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented?: boolean } | undefined;
  navigate?: (name: string, params?: object) => void;
};

export function AppTabBar({ state, descriptors, navigation }: BottomTabBarProps & { navigation?: LegacyNav }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const router = useRouter();
  // FS-36: a challenge in progress is paused and the player confirms before leaving it; `pending` is where to go then.
  const [pending, setPending] = useState<(() => void) | null>(null);
  // Landscape: the menu folded in a hamburger button; open, the 5 tabs show to its left.
  const [open, setOpen] = useState(false);

  const items = state.routes.map((route, index) => {
    const { options } = descriptors[route.key];
    const focused = state.index === index;
    const color = focused ? colors.brandText : colors.muted;
    const label = typeof options.title === "string" ? options.title : route.name;
    // Expo Router doesn't always hand the tab bar a `navigation` object (web): fall back on the router, by path.
    const nav = navigation ?? (descriptors[route.key] as { navigation?: LegacyNav }).navigation;
    // Pressing a tab (even the current one) always opens its first page (FS-36).
    const go = () => {
      resetTab(route.name);
      if (focused) return;
      const event = nav?.emit?.({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (event?.defaultPrevented) return;
      if (nav?.navigate) nav.navigate(route.name, route.params);
      else router.navigate((route.name === "index" ? "/" : `/${route.name}`) as never);
    };
    const onPress = () => {
      const guard = currentGuard();
      if (!guard) return go();
      guard.pause();
      setPending(() => () => {
        guard.quit();
        go();
      });
    };
    const icon = options.tabBarIcon?.({ focused, color, size: landscape ? 20 : 24 });
    return { key: route.key, name: route.name, label, color, focused, onPress, icon, testID: options.tabBarButtonTestID };
  });

  const resume = () => {
    setPending(null);
    currentGuard()?.resume();
  };
  const quit = () => {
    const then = pending;
    setPending(null);
    then?.();
  };
  const confirm = (
    <Modal visible={!!pending} transparent animationType="fade" supportedOrientations={["portrait", "landscape"]} onRequestClose={() => resume()}>
      <View style={styles.backdrop} testID="leave-challenge">
        <View style={styles.dialog}>
          <Text style={styles.dialogTitle}>{tr("Quitter le défi ?")}</Text>
          <Text style={styles.dialogText}>{tr("La partie est en pause. Si tu la quittes, elle ne sera pas comptée.")}</Text>
          <Pressable testID="leave-challenge-resume" onPress={() => resume()} style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]}>
            <Text style={styles.btnPrimaryText}>{tr("Reprendre le défi")}</Text>
          </Pressable>
          <Pressable testID="leave-challenge-quit" onPress={() => quit()} style={({ pressed }) => [styles.btnSecondary, pressed && styles.pressed]}>
            <Text style={styles.btnSecondaryText}>{tr("Quitter le défi")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );

  if (landscape) {
    const current = items.find((it) => it.focused);
    return (
      <>
        {confirm}
        {/* Open: a touch anywhere else folds it back. */}
        {open ? <Pressable testID="tab-menu-outside" style={styles.outside} onPress={() => setOpen(false)} accessibilityLabel={tr("Fermer le menu")} /> : null}
        <View pointerEvents="box-none" style={[styles.floatWrap, { top: insets.top + spacing.xs, right: Math.max(insets.right, spacing.lg) }]}>
          <View style={[styles.floatBar, open && styles.floatBarOpen]} testID="tab-bar-landscape">
            {open
              ? items.map((it) => (
                  <Pressable
                    key={it.key}
                    ref={it.name === "settings" ? tourRef("tab-settings") : undefined}
                    testID={it.testID}
                    onPress={() => {
                      setOpen(false);
                      it.onPress();
                    }}
                    accessibilityRole="tab"
                    accessibilityLabel={it.label}
                    accessibilityState={{ selected: it.focused }}
                    style={({ pressed }) => [styles.floatBtn, it.focused && styles.floatBtnOn, pressed && styles.pressed]}
                  >
                    {it.icon}
                  </Pressable>
                ))
              : null}
            <Pressable
              ref={open ? undefined : tourRef("tab-settings")}
              testID="tab-menu"
              onPress={() => setOpen(!open)}
              accessibilityRole="button"
              accessibilityLabel={open ? tr("Fermer le menu") : tr("Menu")}
              accessibilityHint={current?.label}
              style={({ pressed }) => [styles.floatBtn, open && styles.floatBtnOn, pressed && styles.pressed]}
            >
              {open ? <X size={20} color={colors.onSurface} weight="bold" /> : <List size={22} color={colors.onSurface} weight="bold" />}
            </Pressable>
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      {confirm}
    <View style={[styles.bar, { height: (Platform.OS === "web" ? 64 : 49) + insets.bottom, paddingBottom: insets.bottom }]} testID="tab-bar">
      {items.map((it) => (
        <Pressable
          key={it.key}
          ref={it.name === "settings" ? tourRef("tab-settings") : undefined}
          testID={it.testID}
          onPress={it.onPress}
          accessibilityRole="tab"
          accessibilityLabel={it.label}
          accessibilityState={{ selected: it.focused }}
          style={({ pressed }) => [styles.item, pressed && styles.pressed]}
        >
          {it.icon}
          <Text style={[styles.label, { color: it.color }]} numberOfLines={1}>
            {it.label}
          </Text>
        </Pressable>
      ))}
    </View>
    </>
  );
}

const useStyles = makeStyles((c) => ({
  bar: { flexDirection: "row", backgroundColor: c.surfaceSecondary, borderTopWidth: 1, borderTopColor: c.border },
  item: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  label: { fontFamily: fonts.display, fontSize: 11 },
  floatWrap: { position: "absolute" },
  outside: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  floatBar: { flexDirection: "row", gap: 0, padding: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  // Open, over the header: opaque (the buttons behind showed through the panel's transparency).
  floatBarOpen: { backgroundColor: c.surfaceSecondary, borderColor: c.borderStrong, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  floatBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  floatBtnOn: { backgroundColor: c.surfaceTertiary },
  pressed: { opacity: 0.85, transform: [{ scale: 0.96 }] },
  backdrop: { flex: 1, backgroundColor: c.backdrop, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  dialog: { width: "100%", maxWidth: 360, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, gap: spacing.sm },
  dialogTitle: { fontFamily: fonts.display, fontSize: 20, fontWeight: "700", color: c.onSurface },
  dialogText: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, color: c.onSurfaceSecondary, marginBottom: spacing.sm },
  btnPrimary: { height: 50, borderRadius: radius.pill, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnPrimaryText: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onBrandPrimary },
  btnSecondary: { height: 46, borderRadius: radius.pill, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  btnSecondaryText: { fontFamily: fonts.display, fontSize: 15, color: c.onSurface },
}));
