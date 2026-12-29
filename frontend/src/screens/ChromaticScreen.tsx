import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Play, Stop } from "phosphor-react-native";

import { initAudio, playChordNotes, playNote, preloadNotes, stopChordNotes, type ChordNote } from "@/src/audio/sampler";
import { resumeWebAudio } from "@/src/audio/webAudio";
import { Chip, ChipRow } from "@/src/components/Chip";
import { ExerciseHeader, InfoScope } from "@/src/components/ExerciseFrame";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { landEdges } from "@/src/components/landEdges";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill, PillRow } from "@/src/components/Pill";
import { Score, useScore } from "@/src/components/Score";
import { StudioBackground } from "@/src/components/StudioBackground";
import { useTheory } from "@/src/help/useTheory";
import { tr } from "@/src/i18n";
import { useKeepAwakeWhile } from "@/src/keepAwake";
import { APPROACHES, CHROMA_CHORDS, approachPhrase, approachPlaces, bebopLine, bebopPlaces, softApproach, twoFiveOne, twoFivePlaces, type Cell, type ChromaNote } from "@/src/music/approaches";
import { semiOf, toneLabel, tonesOf, type Tone, type ToneChord } from "@/src/music/chordTones";
import { noteName as spelledName } from "@/src/music/score";
import { CHORDS, DEGREE_META, TUNING, cellKey, pcOf, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { SHARED, okPc, usePref } from "@/src/prefs";
import { useChordRootName, useChordSym, useFormulaNames, useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const KEY_OF: Record<Tone, DegreeKey> = { 1: "root", 3: "third", 5: "fifth", 7: "seventh" };
const NAMES: Record<Tone, string> = { 1: "Tonique", 3: "Tierce", 5: "Quinte", 7: "Septième" };
const VIEWS = [
  { id: "approach", name: "Approche" },
  { id: "bebop", name: "Gamme bebop" },
  { id: "music", name: "II – V – I" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];
const HOW: Record<string, string> = {
  below: "Une case sous la cible.",
  above: "Une case au-dessus de la cible.",
  below2: "Deux cases sous la cible, puis une.",
  above2: "Deux cases au-dessus de la cible, puis une.",
};
const BEAT: Record<ViewId, number> = { approach: 750, bebop: 700, music: 600 };

/**
 * Explorer › Chromatismes (FS-95): the approach notes. Touch a target, a note of the chord, and see and hear the half
 * steps that lead to it; then the bebop scale (one passing note), then the approaches in a II–V–I.
 */
export function ChromaticScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym();
  const rootName = useChordRootName();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const theory = useTheory("chromatic");

  const [rootPc, setRootPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [show, setShow] = usePref<"degrees" | "notes">("chromatic", "show", "notes", (v) => v === "degrees" || v === "notes");
  const [view, setView] = useState<ViewId>("approach");
  const [chord, setChord] = useState<ToneChord>(CHROMA_CHORDS[0]);
  const [tone, setTone] = useState<Tone>(3);
  const [approachId, setApproachId] = useState("below");
  const [late, setLate] = useState(false); // the target half a beat late
  const [added, setAdded] = useState(true); // the bebop scale's passing note
  const [chromatic, setChromatic] = useState(true); // II–V–I with its approaches
  const [bar, setBar] = useState(0); // the bar of the II–V–I on the neck
  const [hand, setHand] = useState<Cell>({ string: 1, fret: 5 }); // where the hand is, kept from one choice to the next
  const [keyOpen, setKeyOpen] = useState(false);
  const approach = APPROACHES.find((a) => a.id === approachId)!;

  const formula = CHORDS.find((c) => c.id === chord.id)!;
  const pref = settings.accidental;
  const nameOf = useFormulaNames(rootPc, formula);
  const chordName = (pc: number, symbol: string) => `${rootName(pc, symbol)}${sym(symbol)}`;
  const written = (n: ChromaNote) => spelledName(n.sp, settings.notation);
  const labelOf = (n: ChromaNote) => (show === "notes" ? written(n) : n.label);

  // ---------- the phrase ----------
  const places = useMemo(
    () => (view === "approach" ? approachPlaces(rootPc, chord, tone, settings.fretCount) : view === "bebop" ? bebopPlaces(rootPc, chord, settings.fretCount) : twoFivePlaces(rootPc, settings.fretCount)),
    [view, rootPc, chord, tone, settings.fretCount],
  );
  const idx = useMemo(() => {
    const off = (c: Cell) => Math.abs(c.fret - hand.fret) + 0.4 * Math.abs(c.string - hand.string);
    return places.reduce((best, c, i) => (off(c) < off(places[best]) ? i : best), 0);
  }, [places, hand]);
  const place = places[idx];
  const bars = useMemo(() => (view === "music" ? twoFiveOne(rootPc, chromatic ? approach : null, place as Cell & { min: number }, pref) : null), [view, rootPc, chromatic, approach, place, pref]);
  const notes = useMemo<ChromaNote[]>(
    () => bars?.flatMap((b) => b.notes) ?? (view === "bebop" ? bebopLine(rootPc, chord, added, place, pref) : approachPhrase(rootPc, chord, tone, approach, late, place, pref)),
    [bars, view, rootPc, chord, added, place, tone, approach, late, pref],
  );
  const steps = useMemo(() => notes.map((n) => ({ midi: n.midi, loc: { string: n.string, fret: n.fret } })), [notes]);
  const spelling = useMemo(() => notes.map((n) => n.sp), [notes]);
  const { layout } = useScore(steps, "path", 2, rootPc, formula, settings.showTab, view === "music", null, false, null, spelling);
  const target = notes[notes.length - 1];

  // ---------- sound ----------
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  useKeepAwakeWhile(playing);
  const silence = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopChordNotes();
  };
  const stop = () => {
    silence();
    setPlaying(false);
    setActive(null);
  };
  useEffect(() => {
    preloadNotes(Array.from({ length: 48 }, (_, i) => 40 + i));
    return () => {
      timers.current.forEach(clearTimeout);
      stopChordNotes();
    };
  }, []);
  // Anything changed: the phrase being played is no longer the one shown.
  useEffect(() => stop, [notes]); // eslint-disable-line react-hooks/exhaustive-deps
  const barOfNote = (i: number) => Math.min(2, Math.floor(i / 4)); // II–V–I: four notes a bar
  /** The phrase over the chord, struck softly on every beat: the beat is heard, so is what falls beside it. */
  const play = () => {
    stop();
    resumeWebAudio();
    initAudio();
    const beat = BEAT[view];
    const each = bars ? beat : beat / 2;
    const beats = bars ? 12 : view === "bebop" ? 6 : 4;
    const mine = new Set(notes.map((n) => n.midi));
    const hits: ChordNote[] = notes.map((n, i) => ({ midi: n.midi, at: i * each, len: i === notes.length - 1 ? beats * beat - i * each : each * 1.05 }));
    for (let b = 0; b < beats; b++) {
      const over = bars ? bars[Math.floor(b / 4)] : { rootPc, chord };
      const low = 40 + pcOf(over.rootPc - 40);
      ([1, 3, 7] as Tone[]).map((d) => low + semiOf(over.chord, d)).filter((m) => !mine.has(m)).forEach((midi) => hits.push({ midi, at: b * beat, len: beat * 0.8, gain: 0.32 }));
    }
    playChordNotes(hits, settings.volume);
    notes.forEach((_, i) =>
      timers.current.push(
        setTimeout(() => {
          setActive(i);
          if (bars) setBar(barOfNote(i));
        }, i * each),
      ),
    );
    timers.current.push(
      setTimeout(() => {
        timers.current = [];
        setPlaying(false);
        setActive(null);
      }, beats * beat),
    );
    setPlaying(true);
  };

  // ---------- pieces ----------
  const neck = useMemo(() => {
    const marks = new Map<string, ChordMark>();
    const put = (n: ChromaNote, m: Partial<ChordMark> = {}) => {
      const degree = n.tone ? KEY_OF[n.tone] : "root";
      const label = show === "notes" ? spelledName(n.sp, settings.notation) : n.label;
      const kind = n.role === "approach" ? "incoming" : n.tone && !(view === "approach" && n.role === "lead") ? "played" : "scale";
      marks.set(cellKey(n.string, n.fret), { kind, degree, label, lead: kind === "incoming", ...m });
    };
    if (bars) {
      // One bar at a time: its chord, its approach, and the third it leads to (ringed in amber).
      const b = Math.min(bar, 2);
      if (bars[b + 1]) put(bars[b + 1].notes[0], { next: true });
      bars[b].notes.forEach((n) => put(n));
    } else {
      if (view === "approach") {
        // The chord around the target, as rings.
        const tones = new Map(tonesOf(chord).map((d) => [pcOf(rootPc + semiOf(chord, d)), KEY_OF[d]]));
        TUNING.forEach((open, s) => {
          for (let f = place.fret - 2; f <= place.fret + 2; f++) {
            const degree = tones.get(pcOf(open + f));
            if (degree) marks.set(cellKey(s, f), { kind: "ghost", degree, label: "" });
          }
        });
      }
      notes.forEach((n) => put(n, view === "approach" && n.role === "target" ? { ring: true } : {}));
    }
    const min = view === "bebop" ? place.fret - 3 : view === "music" ? (place as Cell & { min: number }).min : place.fret - 3;
    const window: BoxWindow = { min, max: view === "approach" ? place.fret + 3 : min + 4, cells: new Set(marks.keys()) };
    return { marks, window };
  }, [bars, bar, view, notes, place, chord, rootPc, show, settings.notation]);
  const lit = active === null ? null : notes[active];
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
        activeMidi={lit ?? null}
      />
      <NeckArrows low label={`${tr("Case {n}", { n: place.fret })} · ${idx + 1}/${places.length}`} onPrev={() => setHand(places[idx - 1])} onNext={() => setHand(places[idx + 1])} hasPrev={idx > 0} hasNext={idx < places.length - 1} testID="chroma-arrows" />
    </View>
  );

  const views = (
    <ChipRow testID="chroma-views">
      {VIEWS.map((v) => (
        <Chip key={v.id} testID={`chroma-view-${v.id}`} label={tr(v.name)} selected={v.id === view} onPress={() => setView(v.id)} />
      ))}
    </ChipRow>
  );
  // The chord (II – V – I: the bar shown on the neck), beside the key.
  const types = bars
    ? bars.map((b, i) => <Chip key={`bar-${i}`} testID={`chroma-bar-${i}`} label={chordName(b.rootPc, b.symbol)} selected={i === bar} onPress={() => setBar(i)} />)
    : CHROMA_CHORDS.map((c) => <Chip key={c.id} testID={`chroma-type-${c.id}`} label={chordName(rootPc, c.symbol)} selected={c.id === chord.id} onPress={() => setChord(c)} />);
  // The target: one button per note of the chord.
  const targets = (
    <View style={styles.targets} testID="chroma-targets">
      {tonesOf(chord).map((d) => {
        const color = colors[DEGREE_META[KEY_OF[d]].color] as string;
        const on = d === tone;
        return (
          <Pressable key={d} testID={`chroma-target-${d}`} onPress={() => setTone(d)} style={({ pressed }) => [styles.target, { borderColor: on ? color : colors.border }, pressed && styles.pressed]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${tr(NAMES[d])} ${toneLabel(d, chord)}`}>
            <Text style={styles.targetName} numberOfLines={1}>{tr(NAMES[d])}</Text>
            <Text style={[styles.targetLabel, { color }]}>{`${toneLabel(d, chord)} · ${nameOf(pcOf(rootPc + semiOf(chord, d)))}`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  const approaches = (
    <ChipRow testID="chroma-approaches">
      {APPROACHES.map((a) => (
        <Chip key={a.id} testID={`chroma-approach-${a.id}`} label={tr(a.name)} selected={(view !== "music" || chromatic) && a.id === approachId} onPress={() => { setApproachId(a.id); setChromatic(true); }} />
      ))}
      {view === "music" ? <Chip testID="chroma-approach-none" label={tr("Sans chromatisme")} selected={!chromatic} onPress={() => setChromatic(false)} /> : null}
    </ChipRow>
  );
  const twoWays = (id: string, a: string, b: string, first: boolean, set: (first: boolean) => void) => (
    <ChipRow testID={`chroma-${id}`}>
      <Chip testID={`chroma-${id}-yes`} label={tr(a)} selected={first} onPress={() => set(true)} />
      <Chip testID={`chroma-${id}-no`} label={tr(b)} selected={!first} onPress={() => set(false)} />
    </ChipRow>
  );

  const says = (() => {
    if (view === "music") return chromatic ? tr("La tierce de chaque accord tombe sur le premier temps ; la fin de la mesure y mène.") : tr("Les mêmes accords, sans note étrangère. Compare avec une approche.");
    if (view === "bebop") {
      const beats = notes.filter((_, i) => i % 2 === 0 && i < 8).map((n) => n.label).join("\u00a0");
      if (!added) return tr("Sept notes : dès le deuxième temps, la gamme se décale. Sur les temps : {beats}.", { beats });
      const passing = notes.find((n) => n.role === "approach")!;
      const six = chord.id === "maj7" ? ` ${tr("Ce sont les notes de {c}.", { c: `${rootName(rootPc, "")}6` })}` : "";
      return `${tr("Huit notes : {n} ne fait que passer. Sur les temps : {beats}.", { n: written(passing), beats })}${six}`;
    }
    const last = notes[notes.length - 2];
    const where = late
      ? tr("Décalée d’une croche, c’est {a} qu’on entend sur le temps : la phrase sonne à côté.", { a: written(last) })
      : tr("{t} tombe sur le temps : c’est l’accord qu’on retient.", { t: written(target) });
    const soft = softApproach(rootPc, chord, last.midi) ? ` ${tr("Ici, {a} est déjà dans la gamme : l’effet est plus doux.", { a: written(last) })}` : "";
    return `${tr(HOW[approachId])} ${where}${soft}`;
  })();
  const line = bars ? bars.map((b) => b.notes.map(labelOf).join(" ")).join("  |  ") : view === "approach" ? notes.filter((n) => n.role !== "lead").map(labelOf).join(" → ") : notes.map(labelOf).join(" ");
  const title = (
    <View style={styles.says} accessibilityLiveRegion="polite">
      <Text style={[styles.line, view === "approach" && styles.lineBig]} testID="chroma-line">{line}</Text>
      <Text style={styles.saysText} testID="chroma-says">{says}</Text>
    </View>
  );
  const choices = (
    <>
      {view === "approach" ? targets : null}
      {view !== "bebop" ? <View style={styles.bleed}>{approaches}</View> : null}
      {view === "bebop" ? <View style={styles.bleed}>{twoWays("added", "8 notes", "7 notes", added, setAdded)}</View> : null}
    </>
  );
  const beatChoice = view === "approach" ? <View style={styles.bleed}>{twoWays("beat", "Cible sur le temps", "Décalée d’une croche", !late, (v) => setLate(!v))}</View> : null;
  const score = (
    <Score
      layout={layout}
      activeIndex={active}
      onNotePress={(i) => {
        resumeWebAudio();
        if (bars) setBar(barOfNote(i));
        playNote(notes[i].midi, settings.volume);
      }}
      testID="chroma-score"
    />
  );
  const pills = (
    <>
      <Pill testID="pill-key" label={nameOf(rootPc)} accent onPress={() => setKeyOpen(true)} />
      {types}
      <Pill testID="pill-show" label={show === "degrees" ? tr("Degrés") : tr("Notes")} onPress={() => setShow(show === "degrees" ? "notes" : "degrees")} />
    </>
  );
  const playBar = (small: boolean) => (
    <Pressable testID="chroma-play" onPress={() => (playing ? stop() : play())} style={({ pressed }) => [styles.playRow, small && styles.playRowSmall, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={playing ? tr("Stop") : tr("Écouter")}>
      <View style={[styles.playRound, small && styles.playSmall]}>{playing ? <Stop size={18} color={colors.onBrandPrimary} weight="fill" /> : <Play size={18} color={colors.onBrandPrimary} weight="fill" />}</View>
      <Text style={styles.playTitle} numberOfLines={1}>{`${tr("Écouter")} · ${bars ? "II – V – I" : chordName(rootPc, chord.symbol)}`}</Text>
    </Pressable>
  );
  const wheel = <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />;

  if (landscape) {
    const { availW, bodyMargin } = landEdges(width, insets);
    const sideW = Math.round(Math.max(270, availW * 0.38));
    const leftW = availW - sideW - spacing.md;
    return (
      <InfoScope>
        <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="chroma-screen">
          <StudioBackground />
          <ExerciseHeader onTitle={theory.onTitle} title={tr("Chromatismes")} onBack={onBack} backLabel={tr("Explorer")} landscape testID="chroma" right={<View style={styles.pillsLand}><PillRow inset={false}>{pills}</PillRow></View>} />
          <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm, ...bodyMargin }]}>
            <ScrollView style={{ width: leftW, flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
              {fretboard(fitScale(leftW, 15), 26)}
              {title}
              {score}
            </ScrollView>
            <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
              {playBar(true)}
              <View style={styles.bleed}>{views}</View>
              {choices}
              {beatChoice}
            </ScrollView>
          </View>
          {wheel}
        </View>
        {theory.page}
      </InfoScope>
    );
  }

  return (
    <InfoScope>
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="chroma-screen">
        <StudioBackground />
        <ExerciseHeader onTitle={theory.onTitle} title={tr("Chromatismes")} onBack={onBack} backLabel={tr("Explorer")} landscape={false} testID="chroma" />
        <PillRow testID="chroma-pills">{pills}</PillRow>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.bleed}>{views}</View>
          {choices}
          {title}
          <View style={styles.bleed}>{fretboard(1, 32)}</View>
          {beatChoice}
          <View style={styles.bleed}>{score}</View>
        </ScrollView>
        <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>{playBar(false)}</View>
        {wheel}
      </View>
      {theory.page}
    </InfoScope>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  content: { paddingTop: spacing.xs, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  bleed: { marginHorizontal: -spacing.lg },
  pillsLand: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  targets: { flexDirection: "row", gap: spacing.sm },
  target: { flex: 1, minWidth: 0, minHeight: 48, alignItems: "center", justifyContent: "center", paddingVertical: 4, paddingHorizontal: 2, borderRadius: radius.md, borderWidth: 2, backgroundColor: c.panel },
  targetName: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceSecondary },
  targetLabel: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700" },
  says: { gap: 2 },
  line: { fontFamily: fonts.display, fontSize: 16, lineHeight: 22, fontWeight: "700", color: c.onSurface },
  lineBig: { fontSize: 24, lineHeight: 30 },
  saysText: { fontFamily: fonts.text, fontSize: 14, lineHeight: 19, minHeight: 38, color: c.onSurface },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  playRowSmall: { borderRadius: radius.md, padding: 6 },
  playRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 36, height: 36, borderRadius: 18 },
  playTitle: { flex: 1, fontFamily: fonts.text, fontSize: 14, fontWeight: "600", color: c.onSurface },
  pressed: { opacity: 0.85 },
}));
