// Accueil › Mon parcours (FS-110): the level chosen, how far it goes, and the next step in one touch.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { Glass } from "@/src/components/Glass";
import { countTexts } from "@/src/library/counts";
import { countOf, levelById, nextStep } from "@/src/path/progress";
import { LevelBars, StepDashes } from "@/src/path/parts";
import { W, t } from "@/src/path/texts";
import { usePathState } from "@/src/path/usePath";
import { fonts, makeStyles, radius, spacing } from "@/src/theme";

export function HomePathCard({ style }: { style?: object }) {
  const styles = useStyles();
  const router = useRouter();
  const p = usePathState();
  const level = levelById(p.level);
  const go = (q = "") => router.push(`/parcours${q}` as never);
  const button = (id: string, label: string, onPress: () => void, main = false) => (
    <Pressable key={id} testID={id} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.btn, main && styles.btnMain, pressed && styles.pressed]}>
      <Text style={[styles.btnText, main && styles.btnMainText]} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
  if (!level)
    return (
      <Glass style={style} testID="home-path">
        <Text style={styles.head}>{t(W.title)}</Text>
        <Text style={styles.text}>{t(W.pitch, { steps: countTexts().steps })}</Text>
        <View style={styles.row}>{button("path-choose", t(W.choose), () => go(), true)}</View>
      </Glass>
    );
  const count = countOf(level, p);
  const next = nextStep(level, p);
  return (
    <Glass style={style} testID="home-path">
      <View style={styles.top}>
        <Text style={styles.head}>{t(W.title)}</Text>
        <Pressable testID="path-change" onPress={() => go("?view=levels")} hitSlop={12} accessibilityRole="button">
          <Text style={styles.link}>{t(W.change)}</Text>
        </Pressable>
      </View>
      <View style={styles.level}>
        <LevelBars level={level.id} />
        <View style={styles.flex}>
          <Text style={styles.name}>{t(level.name)}</Text>
          <Text style={styles.text}>{t(count.done > 1 ? W.count : W.count1, { level: t(level.level), ...count })}</Text>
        </View>
      </View>
      <StepDashes {...count} />
      <View>
        <Text style={styles.small}>{next ? t(W.next) : t(level.aside ? W.pathDone : W.finished)}</Text>
        <Text style={styles.next}>{next ? t(next.title) : t(W.all)}</Text>
      </View>
      <View style={styles.row}>
        {next ? button("path-continue", t(W.go), () => go(`?step=${next.id}`), true) : null}
        {next ? null : button("path-party", t(W.party), () => go("?view=party"), true)}
        {button("path-steps", t(W.see), () => go())}
      </View>
    </Glass>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1, minWidth: 0 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  head: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.brandText },
  link: { fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurfaceTertiary },
  level: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  name: { fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface },
  text: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18, color: c.onSurfaceSecondary },
  small: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  next: { fontFamily: fonts.text, fontSize: 15, fontWeight: "600", lineHeight: 20, color: c.onSurface },
  row: { flexDirection: "row", gap: spacing.sm },
  btn: { flex: 1, height: 46, borderRadius: radius.pill, paddingHorizontal: spacing.md, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary },
  btnMain: { backgroundColor: c.brandPrimary },
  btnText: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  btnMainText: { color: c.onBrandPrimary },
  pressed: { opacity: 0.85 },
}));
