import React, { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretRight, MusicNotes, Trophy } from "phosphor-react-native";
import { useRouter } from "expo-router";

import { busily } from "@/src/busy";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Chip, ChipRow } from "@/src/components/Chip";
import { currentCard } from "@/src/components/currentCard";
import { SectionHeader } from "@/src/components/SectionHeader";
import { SettingsGear } from "@/src/components/SettingsGear";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useRevealOnOpen } from "@/src/components/useRevealOnOpen";
import { tr } from "@/src/i18n";
import { EXERCISE_FILTERS, PRESETS, type ExerciseFilter, type ExercisePreset } from "@/src/library/exercises";
import { groupBySection } from "@/src/library/sections";
import { usesNativeTabs } from "@/src/navigation";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Props = { currentId: string | null; onPick: (p: ExercisePreset) => void };

export function ExerciseLibrary({ currentId, onPick }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [filter, setFilter] = useState<ExerciseFilter | null>(null);
  const groups = groupBySection(PRESETS, filter);
  const bottom = usesNativeTabs || landscape ? insets.bottom : 0;
  const router = useRouter();
  const reveal = useRevealOnOpen(currentId); // back from an exercise: the list shows it

  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="exercise-library">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + (landscape ? spacing.xs : spacing.lg) }, landscape && { paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, styles.titleText]}>{tr("S’exercer")}</Text>
          <SettingsGear testID="library-settings" />
        </View>
      </View>
      <ChipRow testID="library-filters">
        <Chip testID="library-filter-all" label={tr("Tout")} selected={filter === null} onPress={() => setFilter(null)} />
        {EXERCISE_FILTERS.map((f) => (
          <Chip key={f.id} testID={`library-filter-${f.id}`} label={tr(f.label)} selected={filter === f.id} onPress={() => setFilter(f.id)} />
        ))}
      </ChipRow>
      <ScrollView {...reveal.scroll} contentContainerStyle={[styles.list, { paddingBottom: bottom + spacing.xl }]} showsVerticalScrollIndicator={false}>
        {groups.map(({ section, items }) => (
          <View key={section.id} style={styles.section} onLayout={reveal.at(`fam:${section.id}`)}>
            <SectionHeader section={section} tab="exercises" />
            <View style={[styles.cards, landscape && styles.cardsWide]} onLayout={reveal.at(`cards:${section.id}`, `fam:${section.id}`)}>
              {items.map((p) => (
                <Pressable
                  key={p.id}
                  testID={`library-card-${p.id}`}
                  onLayout={reveal.at(p.id, `cards:${section.id}`)}
                  onPress={() => busily(() => onPick(p))}
                  style={({ pressed }) => [styles.card, landscape && styles.cardWide, p.id === currentId && styles.cardCurrent, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <View style={styles.cardIcon}>
                    <MusicNotes size={18} color={colors.onSurfaceSecondary} />
                  </View>
                  <View style={styles.cardText}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {tr(p.name)}
                    </Text>
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {tr(p.meta)}
                    </Text>
                  </View>
                  <CaretRight size={18} color={colors.onSurfaceTertiary} weight="bold" />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        {/* Scores and records live in Défis. */}
        <Pressable testID="library-to-defis" onPress={() => router.navigate("/ear" as never)} style={({ pressed }) => [styles.toDefis, pressed && styles.pressed]} accessibilityRole="button">
          <Trophy size={20} color={colors.brandText} weight="duotone" />
          <View style={styles.cardText}>
            <Text style={styles.toDefisTitle}>{tr("Envie de te mesurer ?")}</Text>
            <Text style={styles.cardMeta} numberOfLines={2}>
              {tr("Chrono et records : Trouve le degré, Reconnais l’accord… sont dans Défis.")}
            </Text>
          </View>
          <CaretRight size={18} color={colors.brandText} weight="bold" />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, minHeight: 48, justifyContent: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  titleText: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: 26, fontWeight: "700", color: c.onSurface },
  list: { paddingHorizontal: spacing.lg, gap: spacing.lg, paddingTop: spacing.sm },
  section: { gap: spacing.sm },
  cards: { gap: spacing.sm },
  cardIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  toDefis: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 60, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: c.brandPrimary },
  toDefisTitle: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.brandText },
  cardsWide: { flexDirection: "row", flexWrap: "wrap" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panel,
  },
  cardWide: { width: "48.5%" },
  cardCurrent: currentCard(c),
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardName: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface },
  cardMeta: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
}));
