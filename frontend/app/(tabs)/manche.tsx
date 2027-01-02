import React, { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookOpen, CaretRight, Eye, HandPointing, MusicNotes } from "phosphor-react-native";

import { useQuiet, useTrack } from "@/src/audio/ambiance";
import { busily } from "@/src/busy";
import { Chip, ChipRow } from "@/src/components/Chip";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { currentCard } from "@/src/components/currentCard";
import { SectionHeader } from "@/src/components/SectionHeader";
import { SettingsGear } from "@/src/components/SettingsGear";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useRevealOnOpen } from "@/src/components/useRevealOnOpen";
import { ChordTonesScreen } from "@/src/screens/ChordTonesScreen";
import { ChromaScreen } from "@/src/screens/ChromaScreen";
import { ExplorerScreen } from "@/src/screens/ExplorerScreen";
import { ChordShapeScreen } from "@/src/screens/ChordShapeScreen";
import { HarmonyScreen } from "@/src/screens/HarmonyScreen";
import { ProgressionScreen } from "@/src/screens/ProgressionScreen";
import { SeeBar } from "@/src/path/SeeBar";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";
import { useTabReset } from "@/src/tabNav";
import { noteOpened, useOpenRequest } from "@/src/resume";
import { EXPLORER_FILTERS, EXPLORER_ITEMS, type ExplorerFilter, type ExplorerItem, type ExplorerView } from "@/src/library/explorer";
import { groupBySection } from "@/src/library/sections";

/** The tab: the list or the open card, and under it the step of Mon parcours to confirm. */
export default function ExplorerTab() {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <Explorer />
      </View>
      <SeeBar />
    </View>
  );
}

function Explorer() {
  useSettings(); // re-render when the language changes
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [filter, setFilter] = useState<ExplorerFilter | null>(null);
  const [view, setView] = useState<ExplorerView | null>(null);
  useTrack("menus");
  useQuiet(view !== null); // the background music gives way to a card
  const [lastId, setLastId] = useState<string | null>(null); // the card last opened: shown and highlighted on return
  const reveal = useRevealOnOpen(view ? null : lastId);
  const back = () => setView(null);
  useTabReset("manche", back); // the Explorer tab always opens on the families (FS-36)
  const openItem = (it: ExplorerItem) => {
    if (!it.open) return;
    noteOpened({ tab: "manche", id: it.id, name: it.name }); // the Accueil's « Reprendre » (E10)
    setLastId(it.id);
    setView(it.open);
  };
  useOpenRequest("manche", (id) => {
    const it = EXPLORER_ITEMS.find((x) => x.id === id);
    if (it && !it.soon) openItem(it);
  });

  if (view && "explore" in view) return <ExplorerScreen key={`${view.explore}${view.byString ? "-strings" : ""}`} initialMode={view.explore} byString={view.byString} onBack={back} />;
  if (view && "shape" in view) return <ChordShapeScreen key={view.shape} kind={view.shape} onBack={back} />;
  if (view && "lesson" in view) return <HarmonyScreen onBack={back} />;
  if (view && "cadence" in view) return <ProgressionScreen onBack={back} />;
  if (view && "chroma" in view) return <ChromaScreen key={view.chroma} card={view.chroma} onBack={back} />;
  if (view && "sounds" in view) return <ChordTonesScreen key={view.sounds} kind={view.sounds} onBack={back} />;

  const groups = groupBySection(EXPLORER_ITEMS, filter); // the cards not yet open: « Bientôt », at the end (E12)
  const bottom = usesNativeTabs || landscape ? insets.bottom : 0;

  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="explorer-library">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + (landscape ? spacing.xs : spacing.lg) }, landscape && { paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, styles.titleText]}>{tr("Explorer")}</Text>
          <SettingsGear testID="explorer-settings" />
        </View>
      </View>
      <ChipRow testID="explorer-filters">
        <Chip testID="explorer-filter-all" label={tr("Tout")} selected={filter === null} onPress={() => setFilter(null)} />
        {EXPLORER_FILTERS.map((f) => (
          <Chip key={f.id} testID={`explorer-filter-${f.id}`} label={tr(f.label)} selected={filter === f.id} onPress={() => setFilter(f.id)} />
        ))}
      </ChipRow>
      <ScrollView {...reveal.scroll} contentContainerStyle={[styles.list, { paddingBottom: bottom + spacing.xl }]} showsVerticalScrollIndicator={false}>
        {groups.map(({ section, items }) => (
          <View key={section.id} style={styles.section} onLayout={reveal.at(`grp:${section.id}`)}>
            <SectionHeader section={section} tab="explorer" />
            <View style={[styles.cards, landscape && styles.cardsWide]} onLayout={reveal.at(`cards:${section.id}`, `grp:${section.id}`)}>
              {items.map((it) => (
                <Pressable
                  key={it.id}
                  testID={`explorer-card-${it.id}`}
                  disabled={!it.open}
                  onLayout={reveal.at(it.id, `cards:${section.id}`)}
                  onPress={() => busily(() => openItem(it))}
                  style={({ pressed }) => [styles.card, landscape && styles.cardWide, it.soon && styles.cardSoon, it.id === lastId && styles.cardCurrent, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <View style={styles.cardIcon}>
                    {it.filter === "harmony" ? (
                      <MusicNotes size={18} color={colors.violet} weight="bold" />
                    ) : it.filter === "scales" ? (
                      <Eye size={18} color={colors.brandSecondary} weight="bold" />
                    ) : it.filter === "arps" ? (
                      <BookOpen size={18} color={colors.onSurfaceSecondary} />
                    ) : (
                      <HandPointing size={18} color={colors.onSurfaceSecondary} />
                    )}
                  </View>
                  <View style={styles.cardText}>
                    <Text style={styles.cardName} numberOfLines={2}>
                      {tr(it.name)}
                    </Text>
                    <Text style={styles.cardMeta} numberOfLines={3}>
                      {tr(it.meta)}
                    </Text>
                  </View>
                  {it.isNew ? <Text style={styles.newBadge}>{tr("NOUVEAU")}</Text> : null}
                  {it.soon ? <Text style={styles.soon}>{tr("À VENIR")}</Text> : <CaretRight size={18} color={colors.onSurfaceTertiary} weight="bold" />}
                </Pressable>
              ))}
            </View>
          </View>
        ))}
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
  newBadge: { fontFamily: fonts.text, fontSize: 10, fontWeight: "700", color: c.onBrandPrimary, backgroundColor: c.brandPrimary, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2, overflow: "hidden" },
  cards: { gap: spacing.sm },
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
  cardSoon: { opacity: 0.6 },
  cardIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardName: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface },
  cardMeta: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary },
  soon: { fontFamily: fonts.text, fontSize: 10, fontWeight: "600", letterSpacing: 0.4, color: c.onSurfaceTertiary, borderWidth: 1, borderColor: c.borderStrong, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3, overflow: "hidden" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
}));
