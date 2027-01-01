// Improviser (FS-87): the tab's first page — the 4 families of progressions to improvise on.
import React from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowBendDownRight, CaretRight, GridFour, Repeat, Waves } from "phosphor-react-native";

import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { currentCard } from "@/src/components/currentCard";
import { SettingsGear } from "@/src/components/SettingsGear";
import { StudioBackground } from "@/src/components/StudioBackground";
import { tr } from "@/src/i18n";
import { improFamilyGroups } from "@/src/music/improProgs";
import { FAMILIES, type Family } from "@/src/music/progressions";
import { usesNativeTabs } from "@/src/navigation";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const ICONS: Record<Family, typeof Repeat> = { cadence: ArrowBendDownRight, tonal: Repeat, modal: Waves, grid: GridFour };

/** `current`: the family just left, highlighted like the cards of the other tabs (FS-105). */
export function ImproviserHub({ current, onPick }: { current: Family | null; onPick: (f: Family) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const bottom = usesNativeTabs || landscape ? insets.bottom : 0;

  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="improviser-hub">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + (landscape ? spacing.xs : spacing.lg) }, landscape && { paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, styles.titleText]}>{tr("Improviser")}</Text>
          <SettingsGear testID="improviser-settings" />
        </View>
        <Text style={styles.lead}>{tr("Les accords tournent avec la rythmique ; le manche montre la gamme de chaque accord et ses notes cibles.")}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.list, landscape && styles.listWide, { paddingBottom: bottom + spacing.xl }]} showsVerticalScrollIndicator={false}>
        {FAMILIES.map((f) => {
          const Icon = ICONS[f.id];
          const items = improFamilyGroups(f.id).flatMap((g) => g.items);
          return (
            <Pressable
              key={f.id}
              testID={`improviser-family-${f.id}`}
              onPress={() => onPick(f.id)}
              style={({ pressed }) => [styles.card, landscape && styles.cardWide, f.id === current && styles.cardCurrent, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <View style={styles.icon}>
                <Icon size={22} color={colors.brandText} weight="bold" />
              </View>
              <View style={styles.text}>
                <Text style={styles.name}>{tr(f.name)}</Text>
                <Text style={styles.what}>{tr(f.what)}</Text>
                <Text style={styles.examples} numberOfLines={2}>
                  {[...new Set(items.map((p) => tr(p.name)))].join(" · ")}
                </Text>
              </View>
              <CaretRight size={18} color={colors.onSurfaceTertiary} weight="bold" />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  titleText: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: 26, fontWeight: "700", color: c.onSurface },
  lead: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18, color: c.onSurfaceTertiary },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  listWide: { flexDirection: "row", flexWrap: "wrap" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panel,
  },
  cardWide: { width: "48.5%" },
  cardCurrent: currentCard(c),
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onSurface },
  what: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary },
  examples: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, marginTop: 2 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
}));
