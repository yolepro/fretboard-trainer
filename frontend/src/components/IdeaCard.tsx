import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowsClockwise, Lightbulb, X } from "phosphor-react-native";

import { tr } from "@/src/i18n";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

/** « Une idée » (FS-103): asks for a playing instruction. `round`: the landscape header, no label. */
export function IdeaButton({ onPress, round, on }: { onPress: () => void; round?: boolean; on?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      testID="impro-idea-button"
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={tr("Une idée")}
      accessibilityState={{ selected: !!on }}
      style={({ pressed }) => [round ? styles.round : styles.button, on && styles.on, pressed && styles.pressed]}
    >
      <Lightbulb size={round ? 18 : 16} color={colors.brandText} weight={on ? "fill" : "bold"} />
      {round ? null : <Text style={styles.buttonText}>{tr("Une idée")}</Text>}
    </Pressable>
  );
}

/** The instruction, kept on screen while playing: another one, or close it. */
export function IdeaCard({ text, compact, onAnother, onClose }: { text: string; compact?: boolean; onAnother: () => void; onClose: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.card, compact && styles.cardCompact]} testID="impro-idea">
      <Lightbulb size={18} color={colors.brandText} weight="fill" />
      <Text testID="impro-idea-text" style={[styles.text, compact && styles.textCompact]} numberOfLines={compact ? 1 : 3} adjustsFontSizeToFit={compact} minimumFontScale={0.8}>
        {tr(text)}
      </Text>
      <Pressable testID="impro-idea-another" onPress={onAnother} hitSlop={8} style={({ pressed }) => [styles.icon, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={tr("Une autre idée")}>
        <ArrowsClockwise size={18} color={colors.onSurface} weight="bold" />
      </Pressable>
      <Pressable testID="impro-idea-close" onPress={onClose} hitSlop={8} style={({ pressed }) => [styles.icon, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={tr("Fermer l’idée")}>
        <X size={16} color={colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
    </View>
  );
}
export const IDEA_H = 34; // the compact card, in landscape

const useStyles = makeStyles((c) => ({
  button: { flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: c.surfaceSecondary },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  on: { backgroundColor: c.brandTertiary },
  buttonText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurface },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.brandPrimary,
    backgroundColor: c.panel,
  },
  cardCompact: { height: IDEA_H, marginHorizontal: 0, marginBottom: 0, paddingVertical: 0 },
  text: { flex: 1, minWidth: 0, fontFamily: fonts.text, fontSize: 15, lineHeight: 20, color: c.onSurface },
  textCompact: { fontSize: 14, lineHeight: 18 },
  icon: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.85 },
}));
