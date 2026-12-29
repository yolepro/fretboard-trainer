/**
 * The common frame of an exercise screen (FS-61 / audit E5): the same header and play bar
 * everywhere, so a fix is made once.
 *
 * - ExerciseHeader: back, title (it takes the room left); in landscape the play bar,
 *   compact, after the title.
 * - PlayBar: loop · tempo (metronome, count-in) · rhythm · play, always in this order. Portrait: the bar at the
 *   bottom; landscape: inline in the header. A screen without rhythm leaves `groove` out.
 * - InfoNote: a comment of the screen (how to read the neck…), shown only when Réglages › Explications à l’écran
 *   is on.
 * - ExerciseFrame: the screen itself — background, safe areas, header, pills, content (portrait: a scrolling column
 *   over the play bar; landscape: a left column and a side column).
 */
import { useBusyWhile } from "@/src/busy";
import { GuitarLoader } from "@/src/components/GuitarLoader";
import { TransportButton } from "@/src/components/TransportButton";
import { landEdges } from "@/src/components/landEdges";
import React, { createContext, useContext, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Metronome, Pause, Play, Repeat, SlidersHorizontal, Stop } from "phosphor-react-native";

import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import type { CompingId } from "@/src/audio/comping";
import { type GrooveValue } from "@/src/components/GroovePicker";
import type { GrooveChoice } from "@/src/audio/groove";
import { PillRow } from "@/src/components/Pill";
import { PlayTempo, TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { StudioBackground } from "@/src/components/StudioBackground";
import { usesNativeTabs } from "@/src/navigation";
import { TheoryScreen } from "@/src/help/TheoryScreen";
import { hasTheory } from "@/src/help/theory";
import { SHARED, usePref } from "@/src/prefs";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";
import { tourRef } from "@/src/help/tourTargets";
import { tr } from "@/src/i18n";

// ---------------------------------------------------------------------------------------------------------------
// Comments (« i »)
// ---------------------------------------------------------------------------------------------------------------

const InfoShown = createContext(false);

/** Whether the comments are shown, for the screen around the frame (to leave out a box empty without them). */
export const useInfoShown = () => usePref(SHARED, "showInfo", false)[0];

/** Gives the screen's comments (InfoNote) the « i » choice — for a screen not built on ExerciseFrame. */
export function InfoScope({ children }: { children: ReactNode }) {
  return <InfoShown.Provider value={useInfoShown()}>{children}</InfoShown.Provider>;
}

/**
 * Landscape: the button that opens the exercise's sheet (its description and its settings) — ringed in orange like
 * the other buttons of the bar. (The « i » that showed / hid the comments is gone: Réglages › Explications à l’écran.)
 */
export function SheetButton({ onPress, testID, tour }: { onPress: () => void; testID: string; tour?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable ref={tour ? tourRef("sheet-btn") : undefined} testID={testID} onPress={onPress} style={({ pressed }) => [styles.infoLand, pressed && styles.pressed]} accessibilityLabel={tr("Réglages de l’exercice")} hitSlop={6}>
      <SlidersHorizontal size={20} color={colors.brandText} weight="bold" />
    </Pressable>
  );
}

/** A comment of the screen: shown only with Réglages › Explications à l’écran (nothing, no room taken, otherwise). */
export function InfoNote({ children, style, testID }: { children: ReactNode; style?: object; testID?: string }) {
  const styles = useStyles();
  if (!useContext(InfoShown)) return null;
  return (
    <Text style={[styles.info, style]} testID={testID}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------------------------------------------

type HeaderProps = {
  title: string;
  landTitle?: string; // landscape: a shorter title, when the controls on its right need the room
  onBack: () => void;
  backLabel?: string;
  onTitle?: () => void; // the title (and its small i) opens the exercise's « Théorie » page
  landscape: boolean;
  right?: ReactNode; // landscape: the play bar
  testID: string;
};

export function ExerciseHeader({ title, landTitle, onTitle, onBack, backLabel, landscape, right, testID }: HeaderProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        landscape ? { paddingTop: insets.top + spacing.xs, paddingBottom: spacing.xs, paddingLeft: Math.max(insets.left, spacing.lg) - insets.left, paddingRight: LANDSCAPE_NAV_W + spacing.md, gap: spacing.sm } : { paddingTop: insets.top + spacing.sm },
      ]}
    >
      <Pressable testID={`${testID}-back`} onPress={onBack} style={({ pressed }) => [styles.round, pressed && styles.pressed]} accessibilityLabel={backLabel ?? tr("Retour")} hitSlop={6}>
        <CaretLeft size={20} color={colors.onSurface} weight="bold" />
      </Pressable>
      {/* The title takes the room left (flex: 1 on both platforms — a shrinking width of « auto » vanished on iOS). */}
      {onTitle ? (
        // The title opens the « Théorie » page; a small i says so. Portrait: the room left stays after it.
        <>
          <Pressable testID={`${testID}-theory`} onPress={onTitle} style={[styles.titleBtn, landscape && styles.titleLand]} accessibilityRole="button" accessibilityHint={tr("Théorie")}>
            <Text style={[styles.title, styles.titleShrink, landscape && styles.titleLandText]} numberOfLines={1} adjustsFontSizeToFit={!landscape} minimumFontScale={0.75}>
              {landscape && landTitle ? landTitle : title}
            </Text>
            <View style={styles.theoryI}>
              <Text style={styles.theoryIText}>i</Text>
            </View>
          </Pressable>
          {landscape ? null : <View style={{ flex: 1 }} />}
        </>
      ) : (
        <Text style={[styles.title, landscape ? styles.titleLand : styles.titlePortrait]} numberOfLines={1} adjustsFontSizeToFit={!landscape} minimumFontScale={0.75}>
          {landscape && landTitle ? landTitle : title}
        </Text>
      )}
      {/* Landscape: the title keeps its width (up to 200), the rest goes to the pills and the play bar, pushed right. */}
      {landscape && right ? <View style={styles.rightLand}>{right}</View> : right}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Play bar
// ---------------------------------------------------------------------------------------------------------------

export type TransportProps = {
  /** How the jazz guitar comps (Improviser, FS-101). */
  comping?: { value: CompingId; onChange: (id: CompingId) => void };
  tempo: number;
  onTempo: (n: number) => void;
  loop: boolean;
  onLoop?: (v: boolean) => void;
  metronome: boolean;
  onMetronome: (v: boolean) => void;
  count: number | null;
  sub?: string; // under the tempo (the rhythm, « Préparation… »)
  /** The sound is being computed: the play button turns (both orientations — landscape has no « Préparation… »). */
  preparing?: boolean;
  groove?: GrooveValue; // absent: no rhythm button
  onGroove?: (g: GrooveValue) => void;
  noneName?: string; // the name of « no rhythm » (Nappe…)
  grooveOnly?: GrooveChoice[]; // the grooves this screen can play (Shell voicings, Modes: 4/4 only)
  playing: boolean;
  onPlay: () => void;
  /** With a pause: Play while playing pauses (the screen keeps its place, onPlay goes on from it), and this Stop
   * button — shown while playing or paused — goes back to the start. */
  pause?: { paused: boolean; onStop: () => void };
  testID: string;
};

/**
 * FS-65: the loop and the metronome, two buttons always in view before the tempo (the play bars of every exercise,
 * Harmonie). Their sheet no longer repeats them.
 */
export function LoopMetronome({ testID, loop, onLoop, metronome, onMetronome }: { testID: string; loop: boolean; onLoop?: (v: boolean) => void; metronome: boolean; onMetronome: (v: boolean) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <>
      {onLoop ? (
        <Pressable ref={tourRef("loop")} testID={`${testID}-loop`} onPress={() => onLoop(!loop)} style={[styles.smallBtn, loop && styles.smallBtnOn]} accessibilityLabel={tr("Boucle")} accessibilityState={{ selected: loop }}>
          <Repeat size={18} color={loop ? colors.brandText : colors.onSurfaceTertiary} weight="bold" />
        </Pressable>
      ) : null}
      <Pressable testID={`${testID}-metronome`} onPress={() => onMetronome(!metronome)} style={[styles.smallBtn, metronome && styles.smallBtnOn]} accessibilityLabel={tr("Métronome")} accessibilityState={{ selected: metronome }}>
        <Metronome size={18} color={metronome ? colors.brandText : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
    </>
  );
}

export function PlayBar({ landscape, ...t }: TransportProps & { landscape: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const small = landscape;
  const controls = (
    <>
      <LoopMetronome testID={t.testID} loop={t.loop} onLoop={t.onLoop} metronome={t.metronome} onMetronome={t.onMetronome} />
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
        groove={t.groove && t.onGroove ? { value: t.groove, onChange: t.onGroove, noneName: t.noneName, only: t.grooveOnly } : undefined}
        comping={t.comping}
      />
      {/* 1.125: no Rythmique button — the rhythm is chosen in the tempo's panel; the tempo takes the room. */}
    </>
  );
  useBusyWhile(!!t.preparing);
  const playIcon = t.preparing ? <GuitarLoader size={small ? 24 : 28} ink={colors.onBrandPrimary} /> : t.playing ? t.pause ? <Pause size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />;
  const stopBtn =
    t.pause && (t.playing || t.pause.paused) ? (
      <Pressable testID={`${t.testID}-stop`} onPress={t.pause.onStop} hitSlop={6} style={({ pressed }) => [styles.smallBtn, pressed && styles.pressed]} accessibilityLabel={tr("Stop")}>
        <Stop size={16} color={colors.onSurface} weight="fill" />
      </Pressable>
    ) : null;
  const play = (
    <>
      {stopBtn}
      <Pressable ref={tourRef("play")} testID={`${t.testID}-play`} onPress={t.onPlay} style={({ pressed }) => [styles.play, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={t.preparing ? tr("Préparation…") : t.playing ? (t.pause ? tr("Pause") : tr("Arrêter")) : t.pause?.paused ? tr("Reprendre") : tr("Écouter")}>
        {playIcon}
      </Pressable>
    </>
  );
  if (landscape)
    return (
      <View ref={tourRef("playbar")} collapsable={false} style={[styles.inline, styles.inlineLand]}>
        {/* 1.120: one compound button (loop, metronome, tempo, rhythm) — its panel opens under it. */}
        <TransportButton
          testID={`${t.testID}-transport`}
          bpm={t.tempo}
          min={TEMPO_MIN}
          max={TEMPO_MAX}
          onBpm={t.onTempo}
          loop={t.loop}
          onLoop={t.onLoop}
          metronome={t.metronome}
          onMetronome={t.onMetronome}
          count={t.count}
          sub={t.preparing || !t.groove ? t.sub : undefined}
          groove={t.groove && t.onGroove ? { value: t.groove, onChange: t.onGroove, noneName: t.noneName, only: t.grooveOnly } : undefined}
        comping={t.comping}
        />
        {play}
      </View>
    );
  return (
    <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
      <View ref={tourRef("playbar")} collapsable={false} style={styles.bar}>
        <View style={[styles.inline, { flex: 1 }]}>{controls}</View>
        {play}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------------------------------------------

type FrameProps = {
  theoryId?: string; // the exercise's « Théorie » page (help/theory.ts), opened by the title
  landTitle?: string; // landscape: a shorter title
  testID: string; // the screen's id: « impro » → impro-screen, impro-back, impro-play…
  title: string;
  onBack: () => void;
  backLabel?: string;
  info?: boolean; // the screen has comments (InfoNote), shown with Réglages › Explications à l’écran
  transport?: TransportProps | null; // the play bar (absent: none)
  pills: ReactNode; // the exercise's setting pills (key, progression, settings…)
  portrait: (contentW: number) => ReactNode; // the scrolling column
  landscape: (leftW: number, sideW: number) => { left: ReactNode; side: ReactNode }; // under the pills on the left / the side column
  sheets?: ReactNode;
};

export function ExerciseFrame({ theoryId, landTitle, testID, title, onBack, backLabel, info, transport, pills, portrait, landscape: land, sheets }: FrameProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [theoryOpen, setTheoryOpen] = useState(false);
  const [infoOn] = usePref(SHARED, "showInfo", false); // Réglages › Explications à l’écran (useInfoShown)
  const header = (right?: ReactNode) => (
    <ExerciseHeader title={title} landTitle={landTitle} onTitle={hasTheory(theoryId) ? () => setTheoryOpen(true) : undefined} onBack={onBack} backLabel={backLabel} landscape={landscape} right={right} testID={testID} />
  );

  if (landscape) {
    const { availW, bodyMargin } = landEdges(width, insets); // up to the safe area (1.116.5)
    const sideW = Math.round(Math.max(230, availW * 0.3));
    const leftW = availW - sideW - spacing.md;
    const { left, side } = land(leftW, sideW);
    return (
      <InfoShown.Provider value={!!info && infoOn}>
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID={`${testID}-screen`}>
        <StudioBackground />
        {/* 1.117: the pills come up into the header, between the title and the play bar (the menu is a hamburger now). */}
        {header(
          <>
            {/* The pills follow the title, on the left; the play bar stays at the right end. */}
            <View style={styles.pillsLand}>
              <PillRow inset={false} testID="pills-land">{pills}</PillRow>
            </View>
            {transport ? <PlayBar landscape {...transport} /> : null}
          </>,
        )}
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm, ...bodyMargin }]}>
          {/* The left column scrolls when it is too tall. */}
          <View style={{ width: leftW, gap: spacing.sm }}>
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
              {left}
            </ScrollView>
          </View>
          <ScrollView style={{ width: sideW, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {side}
          </ScrollView>
        </View>
        {sheets}
        <TheoryScreen id={theoryOpen && theoryId ? theoryId : null} onClose={() => setTheoryOpen(false)} />
      </View>
      </InfoShown.Provider>
    );
  }

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <InfoShown.Provider value={!!info && infoOn}>
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID={`${testID}-screen`}>
      <StudioBackground />
      {header()}
      {pills ? <PillRow testID={`${testID}-pills`}>{pills}</PillRow> : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {portrait(contentW)}
      </ScrollView>
      {transport ? <PlayBar landscape={false} {...transport} /> : null}
      {sheets}
      <TheoryScreen id={theoryOpen && theoryId ? theoryId : null} onClose={() => setTheoryOpen(false)} />
    </View>
    </InfoShown.Provider>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md, minHeight: 48 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  infoLand: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: c.brandPrimary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  title: { fontFamily: fonts.display, fontSize: 21, fontWeight: "700", color: c.onSurface },
  titlePortrait: { flex: 1, minWidth: 40 },
  titleBtn: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1, minWidth: 40 },
  titleShrink: { flexShrink: 1 },
  titleLandText: { fontSize: 16 },
  theoryI: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: c.onSurfaceTertiary, alignItems: "center", justifyContent: "center" },
  theoryIText: { fontFamily: fonts.display, fontSize: 12, fontWeight: "700", color: c.onSurfaceTertiary, lineHeight: 14 },
  titleLand: { fontSize: 16, flexShrink: 0, maxWidth: 200 }, // its own width (no flex: 1 — on iOS it beat flexShrink 0); a long title gives a `landTitle`
  pillsLand: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center" },
  rightLand: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: spacing.sm },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.sm },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  bar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  inline: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 1, minWidth: 0 }, // shrinks (tempo, rhythm) so the play button stays in the bar
  inlineLand: { flexShrink: 0 }, // landscape: the whole bar keeps its width (the title and the pills give way), next to the menu
  smallBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  smallBtnOn: { borderColor: c.brandPrimary },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  playSmall: { width: 40, height: 40, borderRadius: 20 },
  info: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17 },
  pressed: { opacity: 0.85 },
}));
