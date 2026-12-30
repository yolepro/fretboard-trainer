import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Play, Stop } from "phosphor-react-native";

import { chordOnce } from "@/src/audio/chordPlay";
import { initAudio, playChordNotes, playNote, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { Chip, ChipRow } from "@/src/components/Chip";
import { ChordScore, fitCount, windowOf } from "@/src/components/ChordScore";
import { ExerciseHeader, InfoScope } from "@/src/components/ExerciseFrame";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { landEdges } from "@/src/components/landEdges";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useTheory } from "@/src/help/useTheory";
import { tr } from "@/src/i18n";
import { useKeepAwakeWhile } from "@/src/keepAwake";
import type { Voicing } from "@/src/music/chordShapes";
import { SEVENTHS, SEVENTH_SETS, TRIADS, TRIAD_SETS, changeDegree, changedTones, chordPlaces, nearestPlace, semiOf, toneLabel, tonesOf, type Tone, type ToneChord, type TonePlace } from "@/src/music/chordTones";
import { CHORDS, DEGREE_META, TUNING, cellKey, pcOf, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { formulaAccidental } from "@/src/music/score";
import { usesNativeTabs } from "@/src/navigation";
import { SHARED, okPc, usePref } from "@/src/prefs";
import { useChordSym, useFormulaNames, useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const KEY_OF: Record<Tone, DegreeKey> = { 1: "root", 3: "third", 5: "fifth", 7: "seventh" };
const NAMES: Record<Tone, string> = { 1: "Tonique", 3: "Tierce", 5: "Quinte", 7: "Septième" };
/** What the change says, by « from>to ». */
const CHANGES: Record<string, string> = {
  "maj>min": "La tierce descend d’une case : l’accord devient mineur, plus sombre.",
  "min>maj": "La tierce monte d’une case : l’accord devient majeur, plus clair.",
  "maj>aug": "La quinte monte d’une case : l’accord devient augmenté, comme suspendu.",
  "aug>maj": "La quinte redescend d’une case : l’accord redevient majeur, stable.",
  "min>dim": "La quinte descend d’une case : l’accord devient diminué, tendu.",
  "dim>min": "La quinte remonte d’une case : l’accord redevient mineur, stable.",
  "maj7>dom7": "La septième descend d’une case : l’accord devient 7, il demande une suite.",
  "dom7>maj7": "La septième monte d’une case : l’accord devient ∆7, doux et posé.",
  "dom7>m7": "La tierce descend d’une case : l’accord devient mineur 7, plus sombre.",
  "m7>dom7": "La tierce monte d’une case : l’accord devient 7, il demande une suite.",
  "maj7>mM7": "La tierce descend d’une case : mineur avec une septième majeure, mystérieux.",
  "mM7>maj7": "La tierce monte d’une case : l’accord redevient ∆7, doux et posé.",
  "m7>mM7": "La septième monte d’une case : mineur avec une septième majeure, mystérieux.",
  "mM7>m7": "La septième descend d’une case : l’accord devient mineur 7, plus doux.",
  "m7>m7b5": "La quinte descend d’une case : l’accord devient demi-diminué, instable.",
  "m7b5>m7": "La quinte remonte d’une case : l’accord redevient mineur 7, plus stable.",
  "m7b5>dim7": "La septième descend encore d’une case : l’accord devient diminué 7, très tendu.",
  "dim7>m7b5": "La septième remonte d’une case : l’accord redevient demi-diminué.",
};
const BASS: Record<Tone, string> = {
  1: "Le 1 est en bas : c’est l’état fondamental.",
  3: "La tierce est en bas : 1er renversement. Les notes changent d’ordre, l’accord garde son nom.",
  5: "La quinte est en bas : 2e renversement. Les notes changent d’ordre, l’accord garde son nom.",
  7: "La septième est en bas : 3e renversement. Les notes changent d’ordre, l’accord garde son nom.",
};
/** Why a degree does not move, by « chord id + degree ». */
const TONIC_STAYS = "Le 1 donne son nom à l’accord : il ne bouge pas.";
const FLAT_FIFTH = "La quinte est diminuée : remets-la à sa place avant de changer la tierce.";
const STUCK: Record<string, string> = {
  dim3: FLAT_FIFTH,
  aug3: "La quinte est augmentée : remets-la à sa place avant de changer la tierce.",
  m7b53: FLAT_FIFTH,
  dim73: FLAT_FIFTH,
  dim75: "La septième est abaissée deux fois : remonte-la avant de changer la quinte.",
  maj75: "Baisse d’abord la septième, puis la tierce : la quinte pourra alors descendre.",
  dom75: "Baisse d’abord la tierce : la quinte pourra alors descendre.",
  mM75: "Baisse d’abord la septième : la quinte pourra alors descendre.",
};
const TITLES = { three: "Accords à 3 sons", four: "Accords à 4 sons" };
const START = "Touche un degré : une seule note bouge, et l’accord change de nom.";

/**
 * Explorer › Accords à 3 sons (FS-6), à 4 sons (FS-7): the triads on three neighbouring strings, the sevenths in Drop 2
 * and Drop 3 on four strings. The degrees are buttons: touching the 3, the 5 or the 7 moves that note by one fret and a sentence says what the chord becomes; the arrows go through the inversions.
 */
export function ChordTonesScreen({ kind, onBack }: { kind: "three" | "four"; onBack: () => void }) {
  const family = kind === "three" ? TRIADS : SEVENTHS;
  const sets = kind === "three" ? TRIAD_SETS : SEVENTH_SETS;
  const prefs = kind === "three" ? "threeSounds" : "fourSounds";
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const theory = useTheory(kind);

  const [rootPc, setRootPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [set, setSet] = usePref<number>(prefs, "set", 0, (n) => n in sets);
  const [show, setShow] = usePref<"degrees" | "notes">(prefs, "show", "degrees", (v) => v === "degrees" || v === "notes");
  const [chord, setChord] = useState<ToneChord>(family[0]);
  // Opens on the first shape with the tonic at the bottom, the easiest to read.
  const [at, setAt] = useState(() => Math.max(0, chordPlaces(rootPc, family[0], family, sets[set], settings.fretCount).findIndex((p) => p.bass === 1)));
  const [before, setBefore] = useState<{ chord: ToneChord; tones: Tone[] } | null>(null); // the chord left by the last change
  const [says, setSays] = useState(() => tr(START));
  const [sheet, setSheet] = useState<"strings" | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);

  const formula = CHORDS.find((c) => c.id === chord.id) ?? CHORDS.find((c) => c.id === "m7")!; // m∆7 is spelled as m7
  const nameOf = useFormulaNames(rootPc, formula);
  const chordName = (c: ToneChord) => `${nameOf(rootPc)}${sym(c.symbol)}`;
  const places = useMemo(() => chordPlaces(rootPc, chord, family, sets[set], settings.fretCount), [rootPc, chord, family, sets, set, settings.fretCount]);
  const idx = Math.min(at, places.length - 1);
  const place = places[idx];
  const old = before ? chordPlaces(rootPc, before.chord, family, sets[set], settings.fretCount)[idx] : null;
  const stringsName = (t: number) => sets[t].strings.map((s) => nameOf(pcOf(TUNING[s]))).join("·");

  const dropName = (t: number) => (sets[t].kind === "close" ? "" : sets[t].kind === "drop2" ? "Drop 2 · " : "Drop 3 · ");

  // ---------- sound ----------
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    stopChordNotes();
    setPlaying(false);
  };
  useEffect(() => {
    preloadNotes(Array.from({ length: 48 }, (_, i) => 40 + i));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      stopChordNotes();
    };
  }, []);
  /** One chord, or two in a row (before → after), as set in Réglages › Accords : façon de jouer. */
  const hear = (list: TonePlace[]) => {
    stop();
    resumeWebAudio();
    initAudio();
    let t = 0;
    const hits = list.flatMap((p) => {
      const one = chordOnce(p.notes.map((n) => n.midi), settings.chordStyle, t);
      t = one.next;
      return one.hits;
    });
    playChordNotes(hits, settings.volume * 0.85);
    timer.current = setTimeout(() => setPlaying(false), t);
    setPlaying(true);
  };

  // ---------- choices ----------
  /** The chord becomes `next` where the hand is, and the sentence says what moved. */
  const become = (next: ToneChord) => {
    const tones = changedTones(chord, next);
    if (tones.length) {
      const known = CHANGES[`${chord.id}>${next.id}`];
      setBefore({ chord, tones });
      setChord(next);
      setSays(known ? tr(known) : tr("{n} notes bougent : {list}.", { n: tones.length, list: tones.map((d) => `${toneLabel(d, chord)} → ${toneLabel(d, next)}`).join(", ") }));
    }
    hear([chordPlaces(rootPc, next, family, sets[set], settings.fretCount)[idx]]);
  };
  const touch = (d: Tone) => {
    const next = changeDegree(family, chord, d);
    if (!next) {
      setSays(tr(d === 1 ? TONIC_STAYS : (STUCK[`${chord.id}${d}`] ?? TONIC_STAYS)));
      return;
    }
    become(next);
  };
  const goTo = (i: number) => {
    setAt(i);
    setBefore(null);
    setSays(tr(BASS[places[i].bass]));
    hear([places[i]]);
  };
  const move = (key: number, strings: number) => {
    stop();
    setAt(nearestPlace(chordPlaces(key, chord, family, sets[strings], settings.fretCount), place));
    setBefore(null);
    setSays(tr(START));
    setRootPc(key);
    setSet(strings);
  };

  // ---------- pieces ----------
  const neck = useMemo(() => {
    const marks = new Map<string, ChordMark>();
    // Where the note was before the degree was touched: a ring.
    if (old && before) old.notes.forEach((n) => before.tones.includes(n.tone) && marks.set(cellKey(n.string, n.fret), { kind: "ghost", degree: KEY_OF[n.tone], label: "" }));
    place.notes.forEach((n) => marks.set(cellKey(n.string, n.fret), { kind: "played", degree: KEY_OF[n.tone], label: show === "notes" ? nameOf(pcOf(n.midi)) : toneLabel(n.tone, chord), ring: before?.tones.includes(n.tone) }));
    const window: BoxWindow = { ...place.zone, cells: new Set(place.notes.map((n) => cellKey(n.string, n.fret))) };
    return { marks, window };
  }, [place, old, before, show, nameOf, chord]);
  const fretboard = (scale: number, rowH: number) => (
    <View>
      <Fretboard
        fretScale={scale}
        rowH={rowH}
        degreeMap={NO_DEGREES}
        visibleLayers={NO_LAYERS}
        labelMode="degree"
        showNeutral={false}
        nameOf={nameOf}
        onNotePress={(midi) => {
          resumeWebAudio();
          playNote(midi, settings.volume);
        }}
        windowRange={neck.window}
        marks={neck.marks}
      />
      <NeckArrows low label={`${tr("{d} en bas", { d: toneLabel(place.bass, chord) })} · ${idx + 1}/${places.length}`} onPrev={() => goTo(idx - 1)} onNext={() => goTo(idx + 1)} hasPrev={idx > 0} hasNext={idx < places.length - 1} testID={`${kind}-arrows`} />
    </View>
  );

  const title = (
    <View style={styles.nameRow}>
      <Text style={styles.chordName} testID={`${kind}-chord-name`} numberOfLines={1}>
        {chordName(chord)}
      </Text>
      <Text style={styles.muted}>{tr(chord.name)}</Text>
    </View>
  );
  // The types, one touch away: the chord changes without moving the hand.
  const types = (
    <ChipRow testID={`${kind}-types`}>
      {family.map((c) => (
        <Chip key={c.id} testID={`${kind}-type-${c.id}`} label={kind === "three" ? tr(c.name) : sym(c.symbol)} selected={c.id === chord.id} onPress={() => become(c)} />
      ))}
    </ChipRow>
  );
  // The recipe: one button per degree, with its distance from the tonic and its note.
  const degrees = (
    <View style={styles.degrees} testID={`${kind}-degrees`}>
      {tonesOf(chord).map((d) => {
        const color = colors[DEGREE_META[KEY_OF[d]].color] as string;
        const stuck = !changeDegree(family, chord, d);
        const n = semiOf(chord, d);
        return (
          <Pressable
            key={d}
            testID={`${kind}-degree-${d}`}
            onPress={() => touch(d)}
            style={({ pressed }) => [styles.degree, { borderColor: color }, stuck && styles.degreeStuck, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`${tr(NAMES[d])} ${toneLabel(d, chord)}`}
          >
            <Text style={styles.degreeName} numberOfLines={1}>{tr(NAMES[d])}</Text>
            <Text style={[styles.degreeLabel, { color }]}>{toneLabel(d, chord)}</Text>
            <Text style={styles.degreeName} numberOfLines={1}>
              {nameOf(pcOf(rootPc + n))}{d === 1 ? "" : `${kind === "four" && landscape ? ` +${n}` : ` · ${tr("{n} cases", { n })}`}`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  const sentence = (
    <View style={styles.says} accessibilityLiveRegion="polite">
      <Text style={styles.saysText} testID={`${kind}-says`}>{says}</Text>
      {before && old ? (
        <Pressable testID={`${kind}-compare`} onPress={() => hear([old, place])} style={({ pressed }) => [styles.compare, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={tr("Écouter avant puis après")}>
          <Text style={styles.compareText} numberOfLines={1}>{`${chordName(before.chord)} → ${chordName(chord)}`}</Text>
        </Pressable>
      ) : null}
    </View>
  );
  const voicings = useMemo<Voicing[]>(
    () =>
      places.map((p) => ({
        name: tr("{d} en bas", { d: toneLabel(p.bass, chord) }),
        rootPc,
        symbol: chord.symbol,
        typeName: chord.name,
        rootString: 6 - p.notes[0].string,
        strings: [5, 4, 3, 2, 1, 0].map((s) => {
          const n = p.notes.find((x) => x.string === s);
          return n ? { fret: n.fret, finger: 0, deg: toneLabel(n.tone, chord) } : null;
        }),
      })),
    [places, chord, rootPc, settings.language], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const score = (w: number) => (
    <View style={{ gap: 6 }}>
      <Text style={styles.sectionTitle}>{tr("Les renversements, le long du manche")}</Text>
      <ChordScore voicings={voicings} idxs={windowOf(idx, fitCount(w, voicings.length, 30, 76), voicings.length)} selected={idx} width={w} labelOf={(v) => v.name} colorNotes accidental={formulaAccidental(rootPc, formula, settings.accidental)} background={colors.surface} onPick={goTo} testID={`${kind}-score`} />
    </View>
  );
  const pills = (
    <>
      <Pill testID="pill-key" label={nameOf(rootPc)} accent onPress={() => setKeyOpen(true)} />
      <Pill testID="pill-strings" label={`${dropName(set)}${stringsName(set)}`} onPress={() => setSheet("strings")} />
      <Pill testID="pill-show" label={show === "degrees" ? tr("Degrés") : tr("Notes")} onPress={() => setShow(show === "degrees" ? "notes" : "degrees")} />
    </>
  );
  const playBar = (small: boolean) => (
    <Pressable testID={`${kind}-play`} onPress={() => (playing ? stop() : hear([place]))} style={({ pressed }) => [styles.playRow, small && styles.playRowSmall, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${tr("Écouter")} ${chordName(chord)}`}>
      <View style={[styles.playRound, small && styles.playSmall]}>{playing ? <Stop size={18} color={colors.onBrandPrimary} weight="fill" /> : <Play size={18} color={colors.onBrandPrimary} weight="fill" />}</View>
      <Text style={styles.playTitle} numberOfLines={1}>{`${tr("Écouter")} · ${chordName(chord)}`}</Text>
    </Pressable>
  );
  const overlays = (
    <>
      <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={(pc) => move(pc, set)} />
      <Sheet visible={sheet === "strings"} onClose={() => setSheet(null)} title={tr("Cordes")} testID={`${kind}-strings-sheet`}>
        {[...new Set(sets.map((x) => x.kind))].map((k) => (
          <View key={k} style={styles.group}>
            {k === "close" ? null : <Text style={styles.groupText}>{tr(k === "drop2" ? "Drop 2 : quatre cordes voisines" : "Drop 3 : une corde sautée au-dessus de la basse")}</Text>}
            <View style={styles.chips}>
              {sets.map((x, t) =>
                x.kind === k ? <Chip key={x.id} testID={`${kind}-strings-${t}`} label={stringsName(t)} selected={t === set} onPress={() => { move(rootPc, t); setSheet(null); }} /> : null,
              )}
            </View>
          </View>
        ))}
      </Sheet>
    </>
  );

  if (landscape) {
    const { availW, bodyMargin } = landEdges(width, insets);
    const sideW = Math.round(Math.max(250, availW * 0.34));
    const leftW = availW - sideW - spacing.md;
    return (
      <InfoScope>
        <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID={`${kind}-screen`}>
          <StudioBackground />
          <ExerciseHeader onTitle={theory.onTitle} title={tr(TITLES[kind])} onBack={onBack} backLabel={tr("Explorer")} landscape testID={kind} right={<View style={styles.pillsLand}>{pills}</View>} />
          <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm, ...bodyMargin }]}>
            <ScrollView style={{ width: leftW, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
              {fretboard(fitScale(leftW, 15), 26)}
              <View style={styles.bleed}>{types}</View>
              {sentence}
            </ScrollView>
            <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
              {title}
              {degrees}
              {playBar(true)}
              {score(sideW)}
            </ScrollView>
          </View>
          {overlays}
        </View>
        {theory.page}
      </InfoScope>
    );
  }

  const contentW = width - insets.left - insets.right - 2 * spacing.lg;
  return (
    <InfoScope>
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID={`${kind}-screen`}>
        <StudioBackground />
        <ExerciseHeader onTitle={theory.onTitle} title={tr(TITLES[kind])} onBack={onBack} backLabel={tr("Explorer")} landscape={false} testID={kind} />
        <PillRow testID={`${kind}-pills`}>{pills}</PillRow>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {title}
          <View style={styles.bleed}>{types}</View>
          {degrees}
          {sentence}
          <View style={styles.bleed}>{fretboard(1, 34)}</View>
          {score(Math.min(contentW, 600))}
        </ScrollView>
        <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>{playBar(false)}</View>
        {overlays}
      </View>
      {theory.page}
    </InfoScope>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.lg, gap: spacing.md },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  bleed: { marginHorizontal: -spacing.lg },
  pillsLand: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  nameRow: { flexDirection: "row", alignItems: "baseline", gap: spacing.sm },
  chordName: { fontFamily: fonts.display, fontSize: 28, fontWeight: "700", color: c.onSurface },
  muted: { fontFamily: fonts.text, fontSize: 14, color: c.onSurfaceTertiary },
  degrees: { flexDirection: "row", gap: spacing.sm },
  degree: { flex: 1, minWidth: 0, alignItems: "center", paddingVertical: 6, paddingHorizontal: 2, borderRadius: radius.md, borderWidth: 2, backgroundColor: c.panel },
  degreeStuck: { borderStyle: "dashed" },
  degreeLabel: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, fontWeight: "700" },
  degreeName: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceSecondary },
  says: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 40 },
  saysText: { flex: 1, fontFamily: fonts.text, fontSize: 14, lineHeight: 19, color: c.onSurface },
  compare: { minHeight: 40, justifyContent: "center", paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: c.brandPrimary, backgroundColor: c.brandTertiary },
  compareText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onBrandTertiary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  group: { gap: spacing.sm, paddingBottom: spacing.sm },
  groupText: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, paddingHorizontal: spacing.lg },
  sectionTitle: { fontFamily: fonts.text, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  playRowSmall: { borderRadius: radius.md, padding: 6 },
  playRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 36, height: 36, borderRadius: 18 },
  playTitle: { flex: 1, fontFamily: fonts.text, fontSize: 14, fontWeight: "600", color: c.onSurface },
  pressed: { opacity: 0.85 },
}));
