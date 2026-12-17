import React from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { CaretRight, Play } from "phosphor-react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/src/components/Glass";
import { StudioBackground } from "@/src/components/StudioBackground";
import { usesNativeTabs } from "@/src/navigation";
import { useKeyName, useSettings } from "@/src/settings";
import { SHARED, okPc, usePref } from "@/src/prefs";
import { okRecent, requestOpen, type Recent } from "@/src/resume";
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
    text: "Gammes par tierces, triades ou arpèges, sur une position ou le long du manche, arpèges à 4 sons, paires de triades, avec partition, tempo, métronome et boucle.",
  },
  {
    title: "Défis",
    text: "Mesure-toi au chrono. Connaître le manche : trouve la note, le degré, la gamme, le degré de l’accord. Entraîner l’oreille : rejoue la note, reconnais l’intervalle ou l’accord. Records, résultats et points faibles.",
  },
  {
    title: "Réglages",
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
  const [recent] = usePref<Recent[]>(SHARED, "recent", [], okRecent);
  const [workKey] = usePref<number>(SHARED, "key", 0, okPc);
  // M5: the best tempo held in S’exercer, in the working key (normal pace, else slow).
  const [records] = usePref<Record<string, number>>(SHARED, "records", {}, (r) => typeof r === "object" && !Array.isArray(r));
  const recordOf = (r: Recent) => (r.tab === "doigte" ? (records[`${r.id}|${workKey}|n`] ?? records[`${r.id}|${workKey}|s`] ?? null) : null);
  const resume = (r: Recent) => {
    requestOpen(r);
    router.navigate(`/${r.tab}` as never);
  };
  const { width, height } = useWindowDimensions();
  const logoSize = Math.min(width, height) * 0.5;

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top, paddingBottom: usesNativeTabs ? insets.bottom : 0, paddingLeft: insets.left, paddingRight: insets.right }]}
      testID="home-screen"
    >
      <StudioBackground />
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
              <Pressable key={`${r.tab}-${r.id}`} testID={`home-resume-${r.id}`} onPress={() => resume(r)} style={({ pressed }) => [styles.resumeRow, i === 0 && styles.resumeFirst, pressed && styles.pressed]} accessibilityRole="button">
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
                    {`${r.tab === "manche" ? tr("Explorer") : tr("S’exercer")} · ${keyName(workKey)}${recordOf(r) ? ` · ${tr("record ♩ {n}", { n: recordOf(r)! })}` : ""}`}
                  </Text>
                </View>
                <CaretRight size={16} color={colors.onSurfaceTertiary} weight="bold" />
              </Pressable>
            ))}
          </Glass>
        ) : null}
        <Glass style={styles.card} testID="home-description">
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <Text style={styles.featureTitle}>{tr(f.title)}</Text>
              <Text style={styles.featureText}>{tr(f.text)}</Text>
            </View>
          ))}
        </Glass>
      </ScrollView>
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
  version: { fontFamily: fonts.display, fontSize: 13, letterSpacing: 2, color: c.onSurfaceTertiary, textAlign: "center" },
}));
