import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, CaretRight, Play, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Chip, SectionLabel } from "@/src/components/Chip";
import { ChordScore, fitCount, windowOf } from "@/src/components/ChordScore";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeySplit, KeyWheel, KeyWheelView, useSheetWheelSize } from "@/src/components/KeyWheel";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { chordOnce } from "@/src/audio/chordPlay";
import { initAudio, playChordNotes, playNote, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { cellKey, isMinorSymbol, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { resumeWebAudio } from "@/src/audio/webAudio";
import {
  CHORD_TYPES,
  OPEN_CHORDS,
  barreVoicing,
  cagedVoicings,
  openVoicing,
  powerVoicing,
  voicingMidis,
  type ChordTypeId,
  type Played,
  type Voicing,
} from "@/src/music/chordShapes";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useKeyNames, useChordRootName, useChordSym } from "@/src/settings";
import { usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

export type ShapeKind = "open" | "barre" | "power" | "caged";
export const SHAPE_TITLES: Record<ShapeKind, string> = {
  open: "Accords ouverts",
  barre: "Accords barrés",
  power: "Power chords",
  caged: "Système CAGED",
};

type SheetId = "type" | "shape" | null;
type Show = "fingers" | "degrees";

const degKey = (d: string): DegreeKey => (d === "1" ? "root" : d.endsWith("3") ? "third" : d.endsWith("5") ? "fifth" : "seventh");
const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();

/** The neck drawing of a shape (strings: Fretboard's 0 = high e): played notes, the other shapes as rings, × = muted. */
function shapeOnNeck(v: Voicing, ghosts: Voicing[], show: "fingers" | "degrees") {
  const marks = new Map<string, ChordMark>();
  ghosts.forEach((g) => g.strings.forEach((s, i) => s && marks.set(cellKey(5 - i, s.fret), { kind: "ghost", degree: degKey(s.deg), label: "" })));
  const played = new Set<string>();
  v.strings.forEach((s, i) => {
    const str = 5 - i;
    if (!s) {
      marks.set(cellKey(str, 0), { kind: "muted", degree: "root", label: "×" });
      return;
    }
    played.add(cellKey(str, s.fret));
    marks.set(cellKey(str, s.fret), { kind: "played", degree: degKey(s.deg), label: show === "fingers" ? (s.fret === 0 ? "0" : String(s.finger || "")) : s.deg });
  });
  const frets = v.strings.filter((s): s is NonNullable<Played> => !!s).map((s) => s.fret);
  const fretted = frets.filter((f) => f > 0);
  const lo = fretted.length ? Math.min(...fretted) : 0;
  const window: BoxWindow = { min: frets.includes(0) ? 0 : lo, max: Math.max(...frets), cells: played };
  // The index finger across several strings at the lowest fret.
  const one = v.strings.map((s, i) => (s && s.fret === lo && lo > 0 && s.finger === 1 ? 5 - i : -1)).filter((x) => x >= 0);
  const barre = show === "fingers" && one.length >= 2 ? { fret: lo, from: Math.min(...one), to: Math.max(...one) } : null;
  return { marks, window, barre };
}

const playedOf = (v: Voicing) => v.strings.filter((s): s is NonNullable<Played> => !!s);
const fretSpan = (v: Voicing): [number, number] => {
  const f = playedOf(v).map((s) => s.fret).filter((n) => n > 0);
  return f.length ? [Math.min(...f), Math.max(...f)] : [0, 0];
};

/** Explorer › Les formes à jouer: a chord shape on the whole neck, a zoom on it, and the score of its shapes. */
export function ChordShapeScreen({ kind, onBack }: { kind: ShapeKind; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const rootName = useChordRootName(); // each chord's root in its own key: B♭m, F♯ (M1)
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [rootPc, setRootPc] = usePref<number>(`shapes:${kind}`, "key", kind === "barre" ? 5 : kind === "power" ? 4 : 0, okPc); // F barré, E5, C CAGED
  const [typeId, setTypeId] = usePref<ChordTypeId>(`shapes:${kind}`, "type", "maj", (t) => CHORD_TYPES.some((c) => c.id === t));
  const [power8, setPower8] = usePref(`shapes:${kind}`, "octave", false);
  const [minor, setMinor] = usePref(`shapes:${kind}`, "minor", false);
  const [idx, setIdx] = useState(0);
  const [show, setShow] = usePref<Show>(`shapes:${kind}`, "show", "fingers", oneOf<Show>(["fingers", "degrees"]));
  const wheelSize = useSheetWheelSize();
  const [keyOpen, setKeyOpen] = useState(false); // power chords: the key alone
  const [sheet, setSheet] = useState<SheetId>(null);
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [pin, setPin] = useState<number[] | null>(null); // while playing: the chords that were on the score, kept in place
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const shown = useRef<number[]>([]); // the chords on the score right now (set by the layout below)

  // Every shape the arrows go through. Barré, power chords and CAGED: the shapes of the same chord along the neck.
  const list: Voicing[] = useMemo(() => {
    if (kind === "open") return OPEN_CHORDS.map((_, i) => openVoicing(i));
    if (kind === "barre") return [barreVoicing(rootPc, typeId, "E"), barreVoicing(rootPc, typeId, "A")];
    if (kind === "power") return ([6, 5, 4] as const).map((s) => powerVoicing(rootPc, s, power8));
    return cagedVoicings(rootPc, minor, 17);
  }, [kind, rootPc, typeId, power8, minor]);
  const at = Math.min(idx, list.length - 1);
  const v = list[at];
  const nameOf = useKeyNames(isMinorSymbol(v.symbol) ? v.rootPc + 3 : v.rootPc); // the chord's notes, spelled in its key (M1)
  const chordName = `${nameOf(v.rootPc)}${sym(v.symbol)}`;
  const [lo, hi] = fretSpan(v);
  const hasOpen = v.strings.some((s) => s?.fret === 0);
  const sameChord = kind !== "open"; // the other shapes of the list are the same chord: ghosts on the neck, positions
  const neck = useMemo(() => shapeOnNeck(v, sameChord ? list.filter((_, i) => i !== at) : [], show), [list, at, v, sameChord, show]);
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };
  const fretboard = (fretScale: number, rowH: number) => (
    <Fretboard
      fretScale={fretScale}
      rowH={rowH}
      degreeMap={NO_DEGREES}
      visibleLayers={NO_LAYERS}
      labelMode="degree"
      showNeutral={false}
      nameOf={nameOf}
      onNotePress={onNotePress}
      windowRange={neck.window}
      marks={neck.marks}
      barre={neck.barre}
    />
  );

  useEffect(() => {
    preloadNotes(Array.from({ length: 30 }, (_, i) => 40 + i));
    return () => {
      timers.current.forEach(clearTimeout);
      stopChordNotes();
    };
  }, []);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopChordNotes();
    setPlaying(false);
    setPin(null);
  };
  useEffect(stop, [list]); // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * Every chord, one after the other, like the progressions: each played once, as set in Réglages › Accords : façon de
   * jouer. Barré, power chords, CAGED: all the shapes of the buttons (not only those that fit on the score), and the
   * score follows the chord being played. Open chords: the chords on the score, which stays still meanwhile.
   */
  const play = () => {
    if (playing) return stop();
    resumeWebAudio(); // Safari (iPhone): the audio clock only runs after a tap
    initAudio();
    const run = sameChord ? list.map((_, i) => i) : shown.current.length ? shown.current.slice() : [at];
    const seq: { midi: number; at: number }[] = [];
    let t = 0;
    run.forEach((i) => {
      const t0 = t;
      const one = chordOnce(voicingMidis(list[i]), settings.chordStyle, t0);
      seq.push(...one.hits);
      t = one.next;
      timers.current.push(setTimeout(() => setIdx(i), t0));
    });
    playChordNotes(seq, settings.volume * 0.85);
    setPin(sameChord ? null : run); // same chord: no pin, the score re-centres on each chord
    setPlaying(true);
    timers.current.push(setTimeout(() => {
      setPlaying(false);
      setPin(null);
    }, t));
  };
  const select = (i: number) => {
    stop();
    setIdx(((i % list.length) + list.length) % list.length);
  };

  const styleLabel = settings.chordStyle === "both" ? tr("Arpégé puis plaqué") : settings.chordStyle === "block" ? tr("Plaqué") : tr("Arpégé");
  const typeLabel = kind === "power" ? (power8 ? "1-5-8" : "1-5") : kind === "caged" ? tr(minor ? "Mineur" : "Majeur") : tr(CHORD_TYPES.find((c) => c.id === typeId)!.name);

  // Names of a shape: on its position chip, above its measure.
  const shortOf = (s: Voicing, i: number) =>
    kind === "caged" ? `${s.name.replace("Forme ", "")} · ${i + 1}` : kind === "barre" ? nameOf(s.rootString === 6 ? 4 : 9) : kind === "power" ? `${tr("Corde")} ${s.rootString}` : `${nameOf(s.rootPc)}${s.symbol}`;
  const chipOf = (s: Voicing, i: number) => (kind === "caged" ? `${tr("Pos.")} ${i + 1} · ${s.name.replace("Forme ", "")}` : kind === "barre" ? tr(s.name) : shortOf(s, i));
  const where = hasOpen && lo === 0 ? tr("au sillet") : `${tr("cases")} ${hasOpen ? 0 : lo}–${hi}`;
  const desc = kind === "open" ? `${tr(v.typeName)} · ${where}` : `${tr(v.name)} · ${where}`;

  // Formula chips: the chord's degrees in order, each with its color.
  const degs = useMemo(() => {
    const order = ["1", "♭3", "3", "5", "♭7", "7"];
    const set = new Set(playedOf(v).map((s) => s.deg));
    return order.filter((d) => set.has(d));
  }, [v]);

  const showLabel = show === "fingers" ? tr("Doigts") : tr("Degrés");
  const toggleShow = () => setShow(show === "fingers" ? "degrees" : "fingers");
  const pills = (
    <>
      {/* FS-42: one button for the key and the chord type. */}
      {kind === "power" ? <Pill testID="pill-key" label={nameOf(rootPc)} accent onPress={() => setKeyOpen(true)} /> : null}
      {kind === "power" ? <Pill testID="pill-type" label={typeLabel} onPress={() => setSheet("type")} /> : null}
      {kind === "barre" || kind === "caged" ? <Pill testID="pill-type" label={`${nameOf(rootPc)} · ${typeLabel}`} accent onPress={() => setSheet("type")} /> : null}
      {kind === "open" ? <Pill testID="pill-shape" label={chordName} accent onPress={() => setSheet("shape")} /> : null}
      {!landscape ? <Pill testID="pill-show" label={showLabel} onPress={toggleShow} /> : null}
    </>
  );
  const chips =
    sameChord && list.length > 1 ? (
      <View style={styles.chips} testID="shape-positions">
        {list.map((s, i) => (
          <Pressable key={i} testID={`shape-pos-${i}`} onPress={() => select(i)} style={({ pressed }) => [styles.posChip, i === at && styles.posChipOn, pressed && styles.pressed]}>
            <Text style={[styles.posChipText, i === at && styles.posChipTextOn]} numberOfLines={1}>
              {chipOf(s, i)}
            </Text>
          </Pressable>
        ))}
      </View>
    ) : null;

  const sheets = (
    <>
      {/* FS-42 / FS-46: key + type in one sheet (barré, CAGED); power chords: the key alone, the type on its own button. */}
      <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />
      <Sheet visible={sheet === "type"} onClose={() => setSheet(null)} title={kind === "power" ? tr("Type") : tr("Tonalité et mode")} testID="shape-type-sheet">
        <KeySplit
          aside={
            kind === "power" ? null : <KeyWheelView size={wheelSize} rootPc={rootPc} nameOf={nameOf} onChange={setRootPc} />
          }
        >
          <View style={styles.wrap}>
            {kind === "barre"
              ? CHORD_TYPES.map((c) => <Chip key={c.id} testID={`type-${c.id}`} label={tr(c.name)} selected={typeId === c.id} onPress={() => { setTypeId(c.id); setSheet(null); }} />)
              : kind === "power"
                ? [false, true].map((o) => <Chip key={String(o)} testID={`type-power-${o ? 8 : 5}`} label={o ? tr("1-5-8 (avec l’octave)") : "1-5"} selected={power8 === o} onPress={() => { setPower8(o); setSheet(null); }} />)
                : [false, true].map((m) => <Chip key={String(m)} testID={`type-${m ? "min" : "maj"}`} label={tr(m ? "Mineur" : "Majeur")} selected={minor === m} onPress={() => { setMinor(m); setIdx(0); setSheet(null); }} />)}
          </View>
        </KeySplit>
      </Sheet>
      <Sheet visible={sheet === "shape"} onClose={() => setSheet(null)} title={tr("Accord")} testID="shape-shape-sheet">
        <View style={{ gap: spacing.md }}>
          {[...new Set(OPEN_CHORDS.map((c) => c.type))].map((t) => (
            <View key={t} style={{ gap: spacing.xs }}>
              <Text style={styles.sheetLabel}>{tr(t)}</Text>
              <View style={styles.wrap}>
                {OPEN_CHORDS.map((c, i) =>
                  c.type === t ? <Chip key={i} testID={`open-${i}`} label={`${rootName(c.root, c.symbol)}${sym(c.symbol)}`} selected={i === at} onPress={() => { select(i); setSheet(null); }} /> : null,
                )}
              </View>
            </View>
          ))}
        </View>
      </Sheet>
    </>
  );

  const playIcon = playing ? <Stop size={18} color={colors.onBrandPrimary} weight="fill" /> : <Play size={18} color={colors.onBrandPrimary} weight="fill" />;
  const backBtn = (
    <Pressable testID="shape-back" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("Explorer")} hitSlop={6}>
      <CaretLeft size={20} color={colors.onSurface} weight="bold" />
    </Pressable>
  );

  // ---------- Landscape: the whole neck on the left, the score on the side ----------
  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const panelW = Math.round(Math.max(210, Math.min(380, availW * 0.3)));
    const leftW = availW - panelW - spacing.md;
    const bodyH = height - insets.top - insets.bottom - 48 - spacing.xs - spacing.sm;
    const rowH = Math.floor(Math.max(20, Math.min(34, (bodyH - (chips ? 64 : 30) - 30) / 6)));
    const scoreW = panelW - 2 * spacing.sm;
    const k = fitCount(scoreW, list.length);
    const idxs = pin ?? windowOf(at, k, list.length);
    shown.current = idxs;
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="chord-shape-screen">
        <StudioBackground />
        <View style={[styles.header, styles.headerLandscape, { paddingTop: insets.top + spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
          {backBtn}
          <Text style={[styles.title, styles.titleLandscape]} numberOfLines={1} testID="shape-title">
            {tr(SHAPE_TITLES[kind])}
          </Text>
          <View style={styles.headerPills}>
            <PillRow inset={false}>{pills}</PillRow>
          </View>
          <View style={styles.transportPill}>
            {/* Landscape: Doigts / Degrés sits with the play button, so it is never pushed off screen. */}
            <Pressable testID="pill-show" onPress={toggleShow} style={({ pressed }) => [styles.showToggle, pressed && styles.pressed]} accessibilityLabel={showLabel}>
              <Text style={styles.showToggleText}>{showLabel}</Text>
            </Pressable>
            <Pressable testID="shape-play" onPress={play} style={({ pressed }) => [styles.playRound, pressed && styles.pressed]} accessibilityLabel={`${tr("Écouter")} · ${styleLabel}`}>
              {playIcon}
            </Pressable>
          </View>
        </View>
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={{ width: leftW, gap: spacing.sm }}>
            {fretboard(fitScale(leftW, 15), rowH)}
            {chips}
            <Text style={styles.muted} numberOfLines={1}>
              {chordName} · {desc}
            </Text>
          </View>
          <View style={[styles.panel, { width: panelW }]} testID="shape-score-panel">
            <View style={styles.panelHead}>
              <Text style={[styles.sectionTitle, { flex: 1 }]}>{tr("Partition")}</Text>
              {list.length > 1 ? (
                <>
                  <Pressable testID="shape-prev" onPress={() => select(at - 1)} style={({ pressed }) => [styles.miniArrow, pressed && styles.pressed]} accessibilityLabel={tr("Forme précédente")} hitSlop={6}>
                    <CaretLeft size={14} color={colors.onSurface} weight="bold" />
                  </Pressable>
                  <Text style={styles.counter}>
                    {at + 1} / {list.length}
                  </Text>
                  <Pressable testID="shape-next" onPress={() => select(at + 1)} style={({ pressed }) => [styles.miniArrow, pressed && styles.pressed]} accessibilityLabel={tr("Forme suivante")} hitSlop={6}>
                    <CaretRight size={14} color={colors.onSurface} weight="bold" />
                  </Pressable>
                </>
              ) : null}
            </View>
            <ChordScore voicings={list} idxs={idxs} selected={at} width={scoreW} gap={7.5} labelOf={shortOf} colorNotes={show === "degrees"} background={colors.surfaceSecondary} onPick={select} testID="shape-score" />
            {list.length > k && list.length <= 12 ? (
              <View style={styles.dots}>
                {list.map((_, i) => (
                  <View key={i} style={[styles.dot, idxs.includes(i) && styles.dotSeen, i === at && styles.dotOn]} />
                ))}
              </View>
            ) : null}
          </View>
        </View>
        {sheets}
      </View>
    );
  }

  // ---------- Portrait ----------
  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  const k = fitCount(contentW, list.length);
  const idxs = pin ?? windowOf(at, k, list.length);
  shown.current = idxs;

  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="chord-shape-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {backBtn}
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} testID="shape-title">
          {tr(SHAPE_TITLES[kind])}
        </Text>
      </View>
      <PillRow testID="shape-pills">{pills}</PillRow>
      <ScrollView style={styles.middle} contentContainerStyle={styles.middleContent} showsVerticalScrollIndicator={false}>
        <View style={styles.nameRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.chordName} testID="shape-chord-name" numberOfLines={1}>
              {chordName}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {desc}
            </Text>
            {v.note ? (
              <Text style={styles.note} testID="shape-note">
                {tr(v.note)}
              </Text>
            ) : null}
          </View>
          <View style={styles.formula}>
            {degs.map((d) => (
              <View key={d} style={[styles.degChip, { backgroundColor: degColor(d, colors) }]}>
                <Text style={styles.degChipText}>{d}</Text>
              </View>
            ))}
          </View>
        </View>

        {chips}
        {/* The neck of Les gammes (its look follows Réglages); it scrolls to the shape, like a scale position. */}
        <View style={styles.neckBleed}>{fretboard(1, 34)}</View>
        <View style={styles.navRow}>
          <Pressable testID="shape-prev" onPress={() => select(at - 1)} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]} accessibilityLabel={tr("Forme précédente")} hitSlop={6}>
            <CaretLeft size={18} color={colors.onSurface} weight="bold" />
          </Pressable>
          <Text style={[styles.muted, styles.navText]} numberOfLines={1}>
            {kind === "open" ? chordName : chipOf(v, at)} · {at + 1} / {list.length}
          </Text>
          <Pressable testID="shape-next" onPress={() => select(at + 1)} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]} accessibilityLabel={tr("Forme suivante")} hitSlop={6}>
            <CaretRight size={18} color={colors.onSurface} weight="bold" />
          </Pressable>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.sectionTitle}>{sameChord ? `${tr("Partition")} · ${chordName}` : tr("Partition")}</Text>
          <ChordScore voicings={list} idxs={idxs} selected={at} width={contentW} labelOf={shortOf} colorNotes={show === "degrees"} background={colors.surface} onPick={select} testID="shape-score" />
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
        <Pressable testID="shape-play" onPress={play} style={({ pressed }) => [styles.playbar, pressed && styles.pressed]} accessibilityRole="button">
          <View style={styles.playRound}>{playIcon}</View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.playTitle} numberOfLines={1}>{sameChord && list.length > 1 ? tr("Écouter les {n} accords", { n: list.length }) : idxs.length > 1 ? tr("Écouter les {n} accords de la partition", { n: idxs.length }) : tr("Écouter")}</Text>
            <Text style={styles.muted} numberOfLines={1}>
              {styleLabel} · {tr("à changer dans Réglages")}
            </Text>
          </View>
        </Pressable>
      </View>
      {sheets}
    </View>
  );
}

function degColor(d: string, c: ReturnType<typeof useTheme>["colors"]) {
  if (d === "1") return c.degreeRoot;
  if (d.endsWith("3")) return c.degree3rd;
  if (d.endsWith("5")) return c.degree5th;
  return c.degree7th;
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md, minHeight: 48 },
  headerLandscape: { gap: spacing.sm, paddingBottom: spacing.xs },
  headerPills: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 24, fontWeight: "700", color: c.onSurface },
  titleLandscape: { flexGrow: 0, flexShrink: 1, flexBasis: "auto", fontSize: 17, maxWidth: 128 },
  showToggle: { height: 40, paddingHorizontal: spacing.md, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  showToggleText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurface },
  transportPill: { flexDirection: "row", alignItems: "center", gap: 4, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, flexShrink: 0 },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  panel: { alignSelf: "flex-start", padding: spacing.sm, gap: 4, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  panelHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  miniArrow: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  counter: { fontFamily: fonts.text, fontSize: 11, fontWeight: "600", color: c.onSurfaceSecondary, minWidth: 30, textAlign: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 5, paddingTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.border },
  dotSeen: { backgroundColor: c.onSurfaceTertiary },
  dotOn: { backgroundColor: c.brandPrimary },
  middle: { flex: 1 },
  middleContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.md },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  chordName: { fontFamily: fonts.display, fontSize: 32, fontWeight: "700", color: c.onSurface },
  muted: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary },
  note: { fontFamily: fonts.text, fontSize: 12, color: c.brandPrimary, marginTop: 2 },
  sectionTitle: { fontFamily: fonts.text, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  formula: { flexDirection: "row", gap: 6, flexShrink: 0 },
  degChip: { minWidth: 30, height: 26, paddingHorizontal: 6, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  degChipText: { fontFamily: fonts.display, fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  chips: { flexDirection: "row", gap: 6 },
  posChip: { flex: 1, minHeight: 36, paddingHorizontal: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  posChipOn: { borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  posChipText: { fontFamily: fonts.text, fontSize: 12, fontWeight: "600", color: c.onSurface },
  posChipTextOn: { color: c.brandPrimary },
  neckBleed: { marginHorizontal: -spacing.lg },
  navRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  navText: { flex: 1, textAlign: "center" },
  arrow: { width: 36, height: 44, borderRadius: radius.md, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  mark: { position: "absolute", width: 20, textAlign: "center", fontFamily: fonts.text, lineHeight: 18 },
  dotText: { fontFamily: fonts.display, fontWeight: "700", color: "#FFFFFF" },
  fretNum: { position: "absolute", width: 24, textAlign: "center", fontFamily: fonts.text, fontSize: 10, color: c.onSurfaceTertiary },
  fretNumOn: { color: c.brandPrimary, fontWeight: "700" },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  playRound: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playTitle: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  sheetLabel: { fontFamily: fonts.text, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  pressed: { opacity: 0.85 },
}));
