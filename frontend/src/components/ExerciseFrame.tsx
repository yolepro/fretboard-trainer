/**
 * The common frame of an exercise screen (FS-61 / audit E5): the same header, play bar and « Affichage » sheet
 * everywhere, so a fix is made once.
 *
 * - ExerciseHeader: back, title (it takes the room left), the « Aa » button (Affichage); in landscape the play bar,
 *   compact, after the title.
 * - PlayBar: loop · tempo (metronome, count-in) · rhythm · play, always in this order. Portrait: the bar at the
 *   bottom; landscape: inline in the header. A screen without rhythm leaves `groove` out.
 * - DisplaySheet: the label choices that are global settings (Réglages), reachable without leaving the exercise —
 *   names / degrees (/ fingers), chord symbols, pick strokes: each screen says which ones apply to it.
 * - ExerciseFrame: the screen itself — background, safe areas, header, pills, content (portrait: a scrolling column
 *   over the play bar; landscape: a left column and a side column).
 */
import React, { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Play, Repeat, Stop, TextAa } from "phosphor-react-native";

import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { GroovePicker, type GrooveValue } from "@/src/components/GroovePicker";
import { PillRow } from "@/src/components/Pill";
import { PlayTempo } from "@/src/components/PlayTempo";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

// ---------------------------------------------------------------------------------------------------------------
// Affichage
// ---------------------------------------------------------------------------------------------------------------

/** What the « Affichage » sheet offers on a screen. */
export type DisplayOptions = {
  labels?: boolean; // names / degrees of the notes on the neck
  fingers?: boolean; // + fingers (the exercises in one position)
  symbols?: boolean; // chord symbols: jazz (∆7, ø) / classic (maj7, m7♭5)
  picks?: boolean; // pick strokes
};

export function DisplaySheet({ visible, onClose, options, testID = "display-sheet" }: { visible: boolean; onClose: () => void; options: DisplayOptions; testID?: string }) {
  const styles = useStyles();
  const { settings, update } = useSettings();
  const fingersOn = !!options.fingers && settings.showFingers;
  return (
    <Sheet visible={visible} onClose={onClose} title={tr("Affichage")} testID={testID}>
      {options.labels ? (
        <>
          <SectionLabel>{tr("Étiquettes des notes")}</SectionLabel>
          <ChipRow testID="display-labels">
            <Chip testID="display-label-note" label={tr("Noms")} selected={!fingersOn && settings.labelMode === "note"} onPress={() => update({ labelMode: "note", showFingers: false })} />
            <Chip testID="display-label-degree" label={tr("Degrés")} selected={!fingersOn && settings.labelMode === "degree"} onPress={() => update({ labelMode: "degree", showFingers: false })} />
            {options.fingers ? <Chip testID="display-label-fingers" label={tr("Doigtés")} selected={fingersOn} onPress={() => update({ showFingers: true })} /> : null}
          </ChipRow>
        </>
      ) : null}
      {options.symbols ? (
        <>
          <SectionLabel>{tr("Notation des accords")}</SectionLabel>
          <ChipRow testID="display-symbols">
            <Chip testID="display-symbols-jazz" label={tr("Jazz (C∆7, Cø)")} selected={settings.chordSymbols === "jazz"} onPress={() => update({ chordSymbols: "jazz" })} />
            <Chip testID="display-symbols-classic" label={tr("Classique (Cmaj7, Cm7♭5)")} selected={settings.chordSymbols === "classic"} onPress={() => update({ chordSymbols: "classic" })} />
          </ChipRow>
        </>
      ) : null}
      {options.picks ? (
        <>
          <SectionLabel>{tr("Sens du médiator")}</SectionLabel>
          <ChipRow testID="display-picks">
            <Chip testID="display-picks-on" label={tr("Affiché")} selected={settings.showPicks} onPress={() => update({ showPicks: true })} />
            <Chip testID="display-picks-off" label={tr("Masqué")} selected={!settings.showPicks} onPress={() => update({ showPicks: false })} />
          </ChipRow>
        </>
      ) : null}
      <Text style={styles.hint}>{tr("Ces choix valent pour toute l’application (Réglages).")}</Text>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------------------------------------------

type HeaderProps = {
  title: string;
  onBack: () => void;
  backLabel?: string;
  onDisplay?: () => void; // the « Aa » button (absent: no button)
  landscape: boolean;
  right?: ReactNode; // landscape: the play bar
  testID: string;
};

export function ExerciseHeader({ title, onBack, backLabel, onDisplay, landscape, right, testID }: HeaderProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        landscape ? { paddingTop: insets.top + spacing.xs, paddingBottom: spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md, gap: spacing.sm } : { paddingTop: insets.top + spacing.sm },
      ]}
    >
      <Pressable testID={`${testID}-back`} onPress={onBack} style={({ pressed }) => [styles.round, pressed && styles.pressed]} accessibilityLabel={backLabel ?? tr("Retour")} hitSlop={6}>
        <CaretLeft size={20} color={colors.onSurface} weight="bold" />
      </Pressable>
      {/* The title takes the room left (flex: 1 on both platforms — a shrinking width of « auto » vanished on iOS). */}
      <Text style={[styles.title, landscape && styles.titleLand]} numberOfLines={1} adjustsFontSizeToFit={!landscape} minimumFontScale={0.75}>
        {title}
      </Text>
      {right}
      {onDisplay ? (
        <Pressable testID={`${testID}-display`} onPress={onDisplay} style={({ pressed }) => [styles.round, landscape && styles.roundSmall, pressed && styles.pressed]} accessibilityLabel={tr("Affichage")} hitSlop={6}>
          <TextAa size={20} color={colors.onSurface} weight="bold" />
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Play bar
// ---------------------------------------------------------------------------------------------------------------

export type TransportProps = {
  tempo: number;
  onTempo: (n: number) => void;
  loop: boolean;
  onLoop: (v: boolean) => void;
  metronome: boolean;
  onMetronome: (v: boolean) => void;
  count: number | null;
  sub?: string; // under the tempo (the rhythm, « Préparation… »)
  groove?: GrooveValue; // absent: no rhythm button
  onGroove?: (g: GrooveValue) => void;
  noneName?: string; // the name of « no rhythm » (Nappe…)
  playing: boolean;
  onPlay: () => void;
  testID: string;
};

export function PlayBar({ landscape, ...t }: TransportProps & { landscape: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const small = landscape;
  const controls = (
    <>
      <Pressable testID={`${t.testID}-loop`} onPress={() => t.onLoop(!t.loop)} style={[styles.smallBtn, t.loop && styles.smallBtnOn]} accessibilityLabel={tr("Boucle")}>
        <Repeat size={18} color={t.loop ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <PlayTempo
        testID={`${t.testID}-tempo`}
        compact={landscape}
        bpm={t.tempo}
        onBpm={t.onTempo}
        loop={t.loop}
        onLoop={t.onLoop}
        metronome={t.metronome}
        onMetronome={t.onMetronome}
        count={t.count}
        sub={t.sub}
      />
      {t.groove && t.onGroove ? <GroovePicker value={t.groove} onChange={t.onGroove} noneName={t.noneName} testID={`${t.testID}-groove`} variant={landscape ? "compact" : "button"} /> : null}
    </>
  );
  const play = (
    <Pressable testID={`${t.testID}-play`} onPress={t.onPlay} style={({ pressed }) => [styles.play, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={t.playing ? tr("Arrêter") : tr("Écouter")}>
      {t.playing ? <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );
  if (landscape)
    return (
      <View style={styles.inline}>
        {controls}
        {play}
      </View>
    );
  return (
    <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
      <View style={styles.bar}>
        <View style={styles.inline}>{controls}</View>
        <View style={{ flex: 1 }} />
        {play}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------------------------------------------

type FrameProps = {
  testID: string; // the screen's id: « impro » → impro-screen, impro-back, impro-play…
  title: string;
  onBack: () => void;
  backLabel?: string;
  display?: DisplayOptions; // the « Aa » button and what its sheet offers (absent: no button)
  transport?: TransportProps | null; // the play bar (absent: none)
  pills: ReactNode; // the exercise's setting pills (key, progression, settings…)
  portrait: (contentW: number) => ReactNode; // the scrolling column
  landscape: (leftW: number, sideW: number) => { left: ReactNode; side: ReactNode }; // under the pills on the left / the side column
  sheets?: ReactNode;
};

export function ExerciseFrame({ testID, title, onBack, backLabel, display, transport, pills, portrait, landscape: land, sheets }: FrameProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [displayOpen, setDisplayOpen] = useState(false);
  const header = (right?: ReactNode) => (
    <ExerciseHeader title={title} onBack={onBack} backLabel={backLabel} onDisplay={display ? () => setDisplayOpen(true) : undefined} landscape={landscape} right={right} testID={testID} />
  );
  const displaySheet = display ? <DisplaySheet visible={displayOpen} onClose={() => setDisplayOpen(false)} options={display} testID={`${testID}-display-sheet`} /> : null;

  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(230, availW * 0.3));
    const leftW = availW - sideW - spacing.md;
    const { left, side } = land(leftW, sideW);
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID={`${testID}-screen`}>
        <StudioBackground />
        {header(transport ? <PlayBar landscape {...transport} /> : null)}
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          {/* The left column scrolls when it is too tall; its pills stay in view under it. */}
          <View style={{ width: leftW, gap: spacing.sm }}>
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
              {left}
            </ScrollView>
            <View style={styles.sidePills}>{pills}</View>
          </View>
          <ScrollView style={{ width: sideW, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {side}
          </ScrollView>
        </View>
        {sheets}
        {displaySheet}
      </View>
    );
  }

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID={`${testID}-screen`}>
      <StudioBackground />
      {header()}
      <PillRow testID={`${testID}-pills`}>{pills}</PillRow>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {portrait(contentW)}
      </ScrollView>
      {transport ? <PlayBar landscape={false} {...transport} /> : null}
      {sheets}
      {displaySheet}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md, minHeight: 48 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  roundSmall: { width: 40, height: 40, borderRadius: 20 },
  title: { flex: 1, minWidth: 40, fontFamily: fonts.display, fontSize: 21, fontWeight: "700", color: c.onSurface },
  titleLand: { fontSize: 16 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.sm },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  sidePills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  bar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  inline: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 0 },
  smallBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  smallBtnOn: { borderColor: c.brandPrimary },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 40, height: 40, borderRadius: 20 },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  pressed: { opacity: 0.85 },
}));
