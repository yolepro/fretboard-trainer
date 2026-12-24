import React from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useTheory } from "@/src/help/useTheory";
import { tr } from "@/src/i18n";
import type { Section } from "@/src/library/sections";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

/** The head of a section in S’exercer and Explorer (FS-104): the move drawn on a small neck, its name, its « Théorie » page. */
export function SectionHeader({ section, tab }: { section: Section; tab: "exercises" | "explorer" }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const theory = useTheory(section.theoryId);
  return (
    <View style={styles.block} testID={`section-${section.id}`}>
      <View style={styles.head}>
        <Svg width={52} height={32} viewBox="0 0 52 32" fill="none">
          <Path d="M1 6H51M1 13H51M1 20H51M1 27H51" stroke={colors.muted} strokeWidth={1} />
          <Path d={section.drawing} stroke={colors.brandText} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <Text style={styles.title}>{tr(section.title)}</Text>
        {theory.onTitle ? (
          <Pressable
            testID={`section-${section.id}-theory`}
            onPress={theory.onTitle}
            style={({ pressed }) => [styles.theory, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${tr("Théorie")} · ${tr(section.title)}`}
          >
            <Text style={styles.theoryText}>{tr("Théorie")}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.lead}>{tr(section.lead[tab])}</Text>
      {section.inspiration ? <Text style={styles.inspiration}>{tr(section.inspiration)}</Text> : null}
      {theory.page}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  block: { gap: spacing.xs },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  title: { flex: 1, fontFamily: fonts.text, fontSize: 13, letterSpacing: 1.1, textTransform: "uppercase", fontWeight: "600", color: c.onSurface },
  theory: { minHeight: 44, justifyContent: "center", paddingLeft: spacing.sm },
  theoryText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.brandText },
  lead: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, lineHeight: 18 },
  inspiration: { fontFamily: fonts.text, fontSize: 12, color: c.textSecondary, lineHeight: 16, fontStyle: "italic" },
  pressed: { opacity: 0.85 },
}));
