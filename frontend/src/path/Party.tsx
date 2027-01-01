// The end of a level: the guitar that dances, a few words of its own, and confetti falling once.
import React, { useEffect, useRef } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";

import { useQuiet } from "@/src/audio/ambiance";
import { GuitarLoader } from "@/src/components/GuitarLoader";
import { getLang } from "@/src/i18n";
import { playLevelJingle } from "@/src/path/jingle";
import type { PathLevel } from "@/src/path/levels";
import { LevelBars, StepDashes } from "@/src/path/parts";
import { W, t } from "@/src/path/texts";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

/** `at`: when the level was finished. `all`: every path is. */
export function Party({ level, at, all }: { level: PathLevel; at: number | null; all: boolean }) {
  const styles = useStyles();
  const { settings } = useSettings();
  const volume = useRef(settings.volume); // once, at the volume it opened with
  const n = level.steps.filter((s) => s.open).length;
  const date = at === null ? null : new Date(at).toLocaleDateString(getLang() === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" });
  useQuiet(true); // its own music is heard alone
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const t0 = setTimeout(() => playLevelJingle(level.steps[level.steps.length - 1], volume.current), 250); // the page first
    return () => clearTimeout(t0);
  }, [level]);
  return (
    <View style={styles.wrap} testID="path-party-page">
      <View style={styles.halo}>
        <GuitarLoader size={116} />
      </View>
      <View style={styles.badge}>
        <LevelBars level={level.id} />
        <Text style={styles.badgeText}>{t(level.aside ? W.badgeAside : W.badge, { name: t(level.level) })}</Text>
      </View>
      <Animated.View entering={FadeInDown.duration(450)} style={styles.words}>
        <Text style={styles.title} accessibilityRole="header">
          {t(level.cheer.title)}
        </Text>
        <Text style={styles.text}>{t(level.cheer.text)}</Text>
        {all ? <Text style={[styles.text, styles.strong]}>{t(W.allLevels)}</Text> : null}
      </Animated.View>
      <View style={styles.recap}>
        <StepDashes done={n} total={n} />
        {date ? <Text style={styles.small}>{t(W.recap, { n, date })}</Text> : null}
      </View>
    </View>
  );
}

const PIECES = 36;
/** A number from 0 to 1, always the same for the same piece: nothing jumps when the screen is drawn again. */
const chance = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Confetti over the whole screen, once; touches go through. None when the phone asks for fewer animations. */
export function Confetti() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  if (still) return null;
  const inks = [colors.brandPrimary, colors.violet, colors.success, colors.brandSecondary, colors.error];
  return (
    <View style={FILL} pointerEvents="none" testID="confetti" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: PIECES }, (_, i) => {
        const size = 7 + chance(i, 1) * 6;
        const drift = (chance(i, 2) - 0.5) * 120;
        const turn = 360 + chance(i, 3) * 540;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              top: -24,
              left: chance(i, 4) * width,
              width: size,
              height: i % 3 ? size * 1.7 : size,
              borderRadius: i % 3 ? 2 : size,
              backgroundColor: inks[i % inks.length],
              opacity: 0,
              animationName: {
                "0%": { opacity: 1, transform: [{ translateY: 0 }, { translateX: 0 }, { rotate: "0deg" }] },
                "75%": { opacity: 1, transform: [{ translateY: height * 0.78 }, { translateX: drift }, { rotate: `${turn * 0.75}deg` }] },
                "100%": { opacity: 0, transform: [{ translateY: height + 30 }, { translateX: drift * 1.2 }, { rotate: `${turn}deg` }] },
              },
              animationDuration: `${Math.round(2600 + chance(i, 5) * 1800)}ms`,
              animationDelay: `${Math.round(chance(i, 6) * 900)}ms`,
              animationTimingFunction: "linear",
            }}
          />
        );
      })}
    </View>
  );
}
const FILL = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" } as const;

const useStyles = makeStyles((c) => ({
  wrap: { alignItems: "center", gap: spacing.lg, paddingTop: spacing.xl },
  halo: { width: 176, height: 176, borderRadius: 88, alignItems: "center", justifyContent: "center", backgroundColor: c.amberWash },
  badge: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: c.amberTintBorder, backgroundColor: c.amberTint },
  badgeText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.brandText },
  words: { gap: spacing.sm, alignItems: "center" },
  title: { fontFamily: fonts.display, fontSize: 28, fontWeight: "700", lineHeight: 34, textAlign: "center", color: c.onSurface },
  text: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, textAlign: "center", color: c.onSurfaceSecondary },
  strong: { fontWeight: "700", color: c.onSurface },
  recap: { alignSelf: "stretch", gap: spacing.sm },
  small: { fontFamily: fonts.text, fontSize: 13, textAlign: "center", color: c.onSurfaceTertiary },
}));
