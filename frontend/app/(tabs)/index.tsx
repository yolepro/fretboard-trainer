import React, { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { CaretRight, GearSix, Minus, MusicNotes, Play, Plus } from "phosphor-react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { busily } from "@/src/busy";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Glass } from "@/src/components/Glass";
import { StudioBackground } from "@/src/components/StudioBackground";
import { HomeTour } from "@/src/help/Tour";
import { tourRef } from "@/src/help/tourTargets";
import { HomePathCard } from "@/src/path/HomePathCard";
import { usesNativeTabs } from "@/src/navigation";
import { useKeyName, useSettings } from "@/src/settings";
import { SHARED, okPc, usePref } from "@/src/prefs";
import { okRecent, type Recent } from "@/src/resume";
import { countTexts } from "@/src/library/counts";
import { openInTab } from "@/src/tabNav";
import { useHomeMusic } from "@/src/audio/homeMusic";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { bestRecord } from "@/src/records";
import { liveRecent, tabLabel } from "@/src/recent";
import { APP_VERSION } from "@/src/version";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

// The logo: the pick on its dark disc; the light theme shows the pick alone (1.117.4).
const LOGO = require("@/assets/images/logo.png");
const LOGO_LIGHT = require("@/assets/images/logo-light.png");

// What each part is for, then how much it holds: the numbers come from the app's own lists (library/counts).
const FEATURES = [
  {
    title: "Explorer",
    text: "Vois et entends comment le manche est construit. {explore} pages : gammes, accords, arpèges et harmonie, en position ou le long des cordes.",
  },
  {
    title: "S’exercer",
    text: "Fais-le passer dans les doigts. {exercises} exercices, soit {versions} versions en comptant les gammes, les accords et les 12 tonalités, avec partition, tempo et rythmique.",
  },
  {
    title: "Improviser",
    text: "Joue de la musique. {progressions} progressions dans les 12 tonalités, soit {grids} grilles : un groupe t’accompagne et le manche te montre les notes de chaque accord.",
  },
  {
    title: "Défis",
    text: "Vérifie ce que tu sais. {games} défis au chrono, avec les yeux puis à l’oreille. Tes points faibles te disent quoi travailler.",
  },
  {
    title: "Réglages (la roue dentée, en haut)",
    text: "À ta façon : langue, notation, style de manche, volume, diapason. La roue dentée est aussi en haut de chaque rubrique.",
  },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { settings, update } = useSettings();
  const music = useHomeMusic(settings.homeMusic, settings.volume);
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const keyName = useKeyName();
  // E10: the exercises opened last, with the working key — one touch opens them again, as they were left.
  const [stored] = usePref<Recent[]>(SHARED, "recent", [], okRecent);
  const recent = liveRecent(stored); // the old S’exercer « Impro sur une cadence »: Improviser now (FS-87)
  const [workKey] = usePref<number>(SHARED, "key", 0, okPc);
  // M5: the best tempo held in S’exercer, in the working key (normal pace, else slow).
  const [records] = usePref<Record<string, number>>(SHARED, "records", {}, (r) => typeof r === "object" && !Array.isArray(r));
  const recordOf = (r: Recent) => (r.tab === "doigte" ? bestRecord(records, r.id, workKey) : null);
  const resume = (r: Recent) => {
    openInTab(router, r);
  };
  const [unfolded, setUnfolded] = useState(false); // « Reprendre »: the last one; « + » shows those before
  const counts = countTexts();
  const { width, height } = useWindowDimensions();
  const logoSize = Math.min(width, height) * 0.5;
  const landscape = !usesNativeTabs && width > height; // the tab bar is then a menu at the top right (AppTabBar)

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top, paddingBottom: usesNativeTabs ? insets.bottom : 0, paddingLeft: insets.left, paddingRight: insets.right }]}
      testID="home-screen"
    >
      <StudioBackground />
      {/* Réglages (FS-87): out of the tab bar, a gear up here. */}
      <Pressable
        ref={tourRef("home-gear")}
        testID="home-settings"
        onPress={() => router.push("/settings" as never)}
        style={({ pressed }) => [
          styles.gear,
          // Landscape: the tab menu (hamburger) sits at the top right — the gear goes on its left.
          landscape
            ? { top: insets.top + spacing.xs, right: Math.max(insets.right, spacing.lg) + LANDSCAPE_NAV_W + spacing.sm }
            : { top: insets.top + spacing.sm, right: insets.right + spacing.md },
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={tr("Réglages")}
        hitSlop={8}
      >
        <GearSix size={26} color={colors.onSurfaceSecondary} weight="regular" />
      </Pressable>
      {/* The quiet piece of the Accueil (FS-119): on the other side of the gear. */}
      <Pressable
        testID="home-music"
        onPress={() => {
          resumeWebAudio();
          update({ homeMusic: !settings.homeMusic });
        }}
        style={({ pressed }) => [
          styles.gear,
          landscape
            ? { top: insets.top + spacing.xs, right: Math.max(insets.right, spacing.lg) + LANDSCAPE_NAV_W + spacing.sm + 44 + spacing.sm }
            : { top: insets.top + spacing.sm, left: insets.left + spacing.md },
          settings.homeMusic && styles.musicOn,
          pressed && styles.pressed,
        ]}
        accessibilityRole="switch"
        accessibilityState={{ checked: settings.homeMusic, busy: music === "preparing" }}
        accessibilityLabel={tr("Musique d’ambiance")}
        hitSlop={8}
      >
        <MusicNotes size={22} color={settings.homeMusic ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight={settings.homeMusic ? "fill" : "regular"} />
      </Pressable>
      <ScrollView contentContainerStyle={styles.center} showsVerticalScrollIndicator={false}>
        <Image
          source={scheme === "light" ? LOGO_LIGHT : LOGO}
          style={{ width: logoSize, height: logoSize }}
          contentFit="contain"
          testID="home-logo"
        />
        <Text style={styles.version} testID="app-version">
          {tr("Version")} {APP_VERSION}
        </Text>
        <Text style={styles.tagline}>{tr("Ton manche, enfin sans zones d’ombre")}</Text>
        {recent.length ? (
          <Glass style={styles.card} testID="home-resume">
            <View style={styles.resumeHead}>
              <Text style={styles.featureTitle}>{tr("Reprendre")}</Text>
              {recent.length > 1 ? (
                <Pressable
                  testID="home-resume-more"
                  onPress={() => setUnfolded(!unfolded)}
                  style={({ pressed }) => [styles.resumeMore, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: unfolded }}
                  accessibilityLabel={tr(unfolded ? "Masquer les précédents" : "Voir les précédents")}
                  hitSlop={8}
                >
                  {unfolded ? <Minus size={16} color={colors.onSurface} weight="bold" /> : <Plus size={16} color={colors.onSurface} weight="bold" />}
                </Pressable>
              ) : null}
            </View>
            {(unfolded ? recent : recent.slice(0, 1)).map((r, i) => (
              <Pressable key={`${r.tab}-${r.id}`} testID={`home-resume-${r.id}`} onPress={() => busily(() => resume(r))} style={({ pressed }) => [styles.resumeRow, i === 0 && styles.resumeFirst, pressed && styles.pressed]} accessibilityRole="button">
                {i === 0 ? (
                  <View style={styles.resumePlay}>
                    <Play size={16} color={colors.onBrandPrimary} weight="fill" />
                  </View>
                ) : null}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.resumeName} numberOfLines={1}>
                    {tr(r.name)}
                  </Text>
                  <Text style={styles.resumeSub} numberOfLines={1}>
                    {`${tr(tabLabel(r.tab))} · ${keyName(workKey)}${recordOf(r) ? ` · ${tr("record ♩ {n}", { n: recordOf(r)! })}` : ""}`}
                  </Text>
                </View>
                <CaretRight size={16} color={colors.onSurfaceTertiary} weight="bold" />
              </Pressable>
            ))}
          </Glass>
        ) : null}
        <HomePathCard style={styles.card} />
        <Glass style={styles.card} testID="home-description">
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <Text style={styles.featureTitle}>{tr(f.title)}</Text>
              <Text style={styles.featureText}>{tr(f.text, counts)}</Text>
            </View>
          ))}
        </Glass>
      </ScrollView>
      <HomeTour />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, paddingVertical: spacing.lg, paddingHorizontal: spacing.lg },
  tagline: { fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface, textAlign: "center" },
  card: { alignSelf: "center", width: "100%", maxWidth: 560, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.md },
  feature: { gap: 2, alignItems: "flex-start" },
  featureTitle: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.brandText, textAlign: "left" },
  featureText: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18, color: c.onSurfaceSecondary, textAlign: "left" },
  resumeHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 },
  resumeMore: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary },
  resumeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  resumeFirst: { backgroundColor: c.surfaceTertiary },
  resumePlay: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  resumeName: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  resumeSub: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85 },
  gear: { position: "absolute", zIndex: 2, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  musicOn: { backgroundColor: c.brandTertiary },
  version: { fontFamily: fonts.display, fontSize: 13, letterSpacing: 2, color: c.onSurfaceTertiary, textAlign: "center" },
}));
