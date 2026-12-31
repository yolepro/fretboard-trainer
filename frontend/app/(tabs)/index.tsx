import React from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { CaretRight, GearSix, Play } from "phosphor-react-native";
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
import { okRecent, requestOpen, type Recent } from "@/src/resume";
import { bestRecord } from "@/src/records";
import { liveRecent, tabLabel } from "@/src/recent";
import { APP_VERSION } from "@/src/version";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

// The logo: the pick on its dark disc; the light theme shows the pick alone (1.117.4).
const LOGO = require("@/assets/images/logo.png");
const LOGO_LIGHT = require("@/assets/images/logo-light.png");

const FEATURES = [
  {
    title: "Explorer",
    text: "Les accords : les formes à jouer (accords ouverts, barrés, power chords, système CAGED) avec les doigts, et les progressions d’accords (Les bases du rock, Pop 4 accords, II–V–I…). Les arpèges de n’importe quel accord sur tout le manche. L’harmonie : les 7 degrés d’une tonalité, leur fonction et les accords qui se remplacent. Puis les gammes et modes sur tout le manche, 5 positions dans toutes les tonalités, avec partition et écoute.",
  },
  {
    title: "S’exercer",
    text: "Gammes par intervalles, triades ou arpèges, sur une position ou le long du manche, arpèges à 4 sons, paires de triades, avec partition, tempo, métronome et boucle.",
  },
  {
    title: "Improviser",
    text: "Sur une cadence (parfaite, plagale, rompue, II–V–I…), une progression tonale ou modale, une grille de blues : les accords en boucle avec la rythmique, la gamme de chaque accord et ses notes cibles.",
  },
  {
    title: "Défis",
    text: "Mesure-toi au chrono. Connaître le manche : trouve la note, le degré, la gamme, le degré de l’accord. Entraîner l’oreille : rejoue la note, reconnais l’intervalle ou l’accord. Records, résultats et points faibles.",
  },
  {
    title: "Réglages (la roue dentée, en haut)",
    text: "Langue (français / anglais), notation (Do Ré Mi / C D E), dièses ou bémols, 5 styles de manche, nombre de cases (20 à 24), étiquettes, volume, diapason, test du micro, tes résultats.",
  },
];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  useSettings(); // re-render when the language changes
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
    requestOpen(r);
    router.navigate(`/${r.tab}` as never);
  };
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
        <Text style={styles.tagline}>{tr("Maîtrisez votre manche de guitare")}</Text>
        {recent.length ? (
          <Glass style={styles.card} testID="home-resume">
            <Text style={styles.featureTitle}>{tr("Reprendre")}</Text>
            {recent.map((r, i) => (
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
              <Text style={styles.featureText}>{tr(f.text)}</Text>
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
  resumeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  resumeFirst: { backgroundColor: c.surfaceTertiary },
  resumePlay: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  resumeName: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  resumeSub: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85 },
  gear: { position: "absolute", zIndex: 2, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  version: { fontFamily: fonts.display, fontSize: 13, letterSpacing: 2, color: c.onSurfaceTertiary, textAlign: "center" },
}));
