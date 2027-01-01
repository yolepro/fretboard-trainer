/** Mon parcours: the small drawings shared by its card on the Accueil and its screens. */
import React from "react";
import { View } from "react-native";
import { MusicNotesPlus } from "phosphor-react-native";

import { PATH } from "@/src/path/levels";
import { makeStyles, useTheme } from "@/src/theme";

/** The level as four bars; the path on the modes, as notes. */
export function LevelBars({ level }: { level: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const ranks = PATH.filter((l) => !l.aside);
  const n = ranks.findIndex((l) => l.id === level);
  if (n < 0) return <MusicNotesPlus size={28} color={colors.brandText} weight="fill" />; // a path of its own
  return (
    <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ranks.map((l, i) => (
        <View key={l.id} style={[styles.bar, { height: 8 + i * 6 }, i <= n && styles.on]} />
      ))}
    </View>
  );
}

/** The steps done, one dash each. */
export function StepDashes({ done, total }: { done: number; total: number }) {
  const styles = useStyles();
  return (
    <View style={styles.dashes} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dash, i < done && styles.on]} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 3, height: 26 },
  bar: { width: 6, borderRadius: 2, backgroundColor: c.borderStrong },
  on: { backgroundColor: c.brandPrimary },
  dashes: { flexDirection: "row", gap: 5 },
  dash: { flex: 1, height: 5, borderRadius: 3, backgroundColor: c.borderStrong },
}));
