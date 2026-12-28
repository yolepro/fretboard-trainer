import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePause } from "@/src/components/usePause";
import { clampTempo, useSharedGroove, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { TransportButton } from "@/src/components/TransportButton";
import { landEdges } from "@/src/components/landEdges";
import { useTheory } from "@/src/help/useTheory";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowClockwise, Pause, Play, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { Pill, PillRow } from "@/src/components/Pill";
import { StudioBackground } from "@/src/components/StudioBackground";
import { ExerciseHeader, InfoNote, InfoScope, LoopMetronome } from "@/src/components/ExerciseFrame";
import { initAudio, playChordNotes, playClick, playNote, preloadNotes, stopChordNotes } from "@/src/audio/sampler";
import { startCountIn } from "@/src/audio/countIn";
import { PlayTempo, TEMPO_MAX, TEMPO_MIN } from "@/src/components/PlayTempo";
import { chordOnce } from "@/src/audio/chordPlay";
import { tonesOf, useGroove } from "@/src/audio/groove";
import { resumeWebAudio, webAudioScheduling } from "@/src/audio/webAudio";
import { chordNum } from "@/src/music/progressions";
import {
  FN_ORDER,
  FUNCTIONS,
  START,
  SWAP_NOTE,
  SYMBOL,
  commonPcs,
  degreeChords,
  keyVoicings,
  fnOfDegree,
  progName,
  swapDegree,
  whyOf,
  BASSES,
  type Bass,
  type Placement,
  type DegreeChord,
  type Fn,
} from "@/src/music/harmony";
import { TUNING, cellKey, degreeKeyFromNum, type BoxWindow, type DegreeKey, type IntervalDef } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useKeyNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const NO_DEGREES = new Map<number, IntervalDef>();
const NO_LAYERS = new Set<DegreeKey>();
const DEGREE_RUN = [0, 1, 2, 3, 4, 5, 6, 0];
const pretty = (l: string) => l.replace(/^b/, "♭");

/** Explorer › Harmonie › Les degrés de la gamme: the 7 chords of a key, their function, and which ones replace each other. */
export function HarmonyScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [keyPc, setKeyPc] = usePref<number>(SHARED, "key", 0, okPc); // C
  const nameOf = useKeyNames(keyPc); // the notes spelled in the key (M1)
  const [keyOpen, setKeyOpen] = useState(false);
  const theory = useTheory("degrees"); // the « Théorie » page: the title opens it
  const [tab, setTab] = useState<"degrees" | "functions">("degrees");
  const [sel, setSel] = useState(0); // IΔ
  const [bass, setBass] = usePref<Bass>("harmony", "bass", 6, oneOf<Bass>([6, 5, 4]));
  const [placement, setPlacement] = usePref<Placement>("harmony", "placement", "string", oneOf<Placement>(["string", "zone"]));
  const [prog, setProg] = useState<number[]>(START);
  const [slot, setSlot] = useState(0);
  // Pause (1.131): stopped on a chord of the run, Play goes on from it at once; Stop: back to the start.
  const [pos, setPos] = useState(0); // the chord being played, in the run (the degrees' run holds I twice)
  const pz = usePause(() => stop(), () => {
    setPos(0);
    if (tab === "degrees") setSel(0);
    else setSlot(0);
  });
  const [lastFn, setLastFn] = useState<Fn>("SD");
  const [playing, setPlaying] = useState(false);
  const [groove, setGroove] = useSharedGroove();
  const [tempoPref, setTempo] = useSharedTempo(); // 1.121: shared
  const tempo = clampTempo(tempoPref, TEMPO_MIN, TEMPO_MAX); // E1: the same tempo sheet as everywhere
  const [loop, setLoop] = useSharedLoop(); // 1.121: shared
  const [metronome, setMetronome] = useSharedMetronome();
  const [count, setCount] = useState<number | null>(null); // the count-in beat
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const metroRef = useRef(metronome);
  metroRef.current = metronome;
  const g = useGroove();
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const chords = useMemo(() => degreeChords(keyPc), [keyPc]);
  const nameOfChord = (ch: DegreeChord) => `${nameOf(ch.root)}${sym(ch.quality)}`;
  const notesOf = (pcs: number[]) => pcs.map((p) => nameOf(p)).join(" ");
  const shown = tab === "degrees" ? chords[sel] : chords[prog[slot]];
  const voicings = useMemo(() => keyVoicings(chords, bass, placement), [chords, bass, placement]);
  const v = voicings[shown.deg];
  const fn = FUNCTIONS[shown.fn];

  const neck = useMemo(() => {
    const marks = new Map<string, ChordMark>();
    v.muted.forEach((s) => marks.set(cellKey(s, 0), { kind: "muted", degree: "root", label: "×" }));
    v.notes.forEach((n) => marks.set(cellKey(n.string, n.fret), { kind: "played", degree: degreeKeyFromNum(chordNum(shown, TUNING[n.string] + n.fret)), label: pretty(n.label) }));
    const window: BoxWindow = { min: v.min, max: v.max, cells: new Set(v.notes.map((n) => cellKey(n.string, n.fret))) };
    return { marks, window };
  }, [v, shown]);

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
    g.stop();
    setPlaying(false);
    setCount(null);
  };
  useEffect(() => {
    stop();
    pz.clear();
  }, [keyPc, tab, groove, bass, placement, tempo, metronome]); // eslint-disable-line react-hooks/exhaustive-deps

  const midisOf = (ch: DegreeChord) =>
    voicings[ch.deg].notes.map((n) => TUNING[n.string] + n.fret)
      .sort((a, b) => a - b);
  /**
   * Degrees: the 7 degrees in a row, back to I (FS-33). Fonctions: the progression. Each chord is played once, as set in
   * Réglages › Accords : façon de jouer (arpeggio, strum, or both), like the chord shapes; the chord being played lights up.
   */
  const play = () => {
    if (playing) return pz.pause(); // the chord stays: Play goes on from it
    const resume = pz.resume(); // resumed: from its chord, no count-in; otherwise from the start
    resumeWebAudio();
    initAudio();
    const run = tab === "degrees" ? DEGREE_RUN : prog;
    const from = resume ? Math.min(pos, run.length - 1) : 0;
    if (groove.style !== "none") {
      // With a groove: 1 bar per chord, in a loop (an odd number of chords: the last one twice).
      const steps = run.length % 2 ? [...run, run[run.length - 1]] : run;
      setPlaying(true);
      g.start(
        steps.map((d) => ({ root: chords[d].root, tones: tonesOf(chords[d].root, chords[d].pcs), beats: 4, comp: midisOf(chords[d]) })),
        from,
        { style: groove.style, guitar: groove.guitar, tempo, loop, volume: settings.volume, metronome, countIn: resume ? 0 : settings.countIn },
        (i) => {
          setPos(i);
          if (tab === "degrees") setSel(steps[i]);
          else setSlot(Math.min(i, run.length - 1));
        },
        () => setPlaying(false),
        setCount,
      );
      return;
    }
    // Each chord once, at the tempo (E1); the metronome and the loop as set in the tempo sheet (E2).
    const beat = 60000 / tempo;
    // From chord `start` of the run to its end (a pause goes on from its chord; the loop starts again from the first).
    const pass = (start: number) => {
      const seq: { midi: number; at: number }[] = [];
      const marks: [number, number, number][] = []; // [time, degree, slot]
      let t = 0;
      run.forEach((d, i) => {
        if (i < start) return;
        const one = chordOnce(midisOf(chords[d]), settings.chordStyle, t, beat);
        marks.push([t, d, i]);
        seq.push(...one.hits);
        t = one.next;
      });
      const passMs = Math.ceil(t / (4 * beat) - 1e-6) * 4 * beat;
      playChordNotes(seq, settings.volume * 0.85);
      const t0 = Date.now() + 30;
      for (let k = 0; k * beat < passMs - 1; k++) {
        if (webAudioScheduling) {
          if (metroRef.current) playClick(k % 4, settings.volume, t0 + k * beat);
        } else timers.current.push(setTimeout(() => metroRef.current && playClick(k % 4, settings.volume), k * beat));
      }
      marks.forEach(([at, d, i]) =>
        timers.current.push(
          setTimeout(() => {
            setPos(i);
            if (tab === "degrees") setSel(d);
            else setSlot(i);
          }, at),
        ),
      );
      timers.current.push(setTimeout(() => (loopRef.current ? pass(0) : pz.stopAll()), loopRef.current || metroRef.current ? passMs : t));
    };
    setPlaying(true);
    if (resume) pass(from);
    else startCountIn(settings.countIn, tempo, settings.volume, setCount, () => pass(from), timers.current);
  };

  /** Touching a degree's tile: select it and hear it (as set in Réglages › Accords : façon de jouer). */
  const pickDegree = (i: number) => {
    stop();
    pz.clear();
    setSel(i);
    resumeWebAudio();
    initAudio();
    playChordNotes(chordOnce(midisOf(chords[i]), settings.chordStyle).hits, settings.volume * 0.85);
  };

  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };
  const tapSlot = (i: number) => {
    stop();
    pz.clear();
    const p = prog.slice();
    p[i] = swapDegree(p[i]);
    setProg(p);
    setSlot(i);
    setLastFn(fnOfDegree(p[i]));
  };

  const same = chords.filter((c) => c.fn === shown.fn && c.deg !== shown.deg);
  const name = progName(prog);

  const tag = (f: Fn) => <Text style={[styles.tag, { backgroundColor: colors[FUNCTIONS[f].color] }]}>{f}</Text>;

  // ---------- Pieces shared by portrait and landscape ----------
  const pills = (
    <>
      <Pill testID="pill-key" label={nameOf(keyPc)} accent onPress={() => setKeyOpen(true)} />
    </>
  );
  /** Par corde: every root on the chosen string. Par zone: IΔ on the chosen string, the other chords around it. */
  const placementPicker = (
    <View style={styles.bassBox} testID="placement-picker">
      {(["string", "zone"] as const).map((p) => (
        <Pressable
          key={p}
          testID={`placement-${p}`}
          onPress={() => setPlacement(p)}
          style={({ pressed }) => [styles.choiceBtn, placement === p && styles.bassBtnOn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ selected: placement === p }}
        >
          <Text style={[styles.bassText, placement === p && styles.bassTextOn]}>{p === "string" ? tr("Par corde") : tr("Par zone")}</Text>
        </Pressable>
      ))}
    </View>
  );
  const bassPicker = (
    <>
      {/* The bass string: the one lit up is the one on the neck. */}
      <View style={styles.bassBox} testID="bass-picker">
        <Text style={styles.bassLabel}>{placement === "string" ? tr("Basse sur la corde") : tr("IΔ sur la corde")}</Text>
        {BASSES.map((b) => (
          <Pressable
            key={b}
            testID={`bass-${b}`}
            onPress={() => setBass(b)}
            style={({ pressed }) => [styles.bassBtn, bass === b && styles.bassBtnOn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityState={{ selected: bass === b }}
            accessibilityLabel={tr("Basse sur la corde {n}", { n: b })}
          >
            <Text style={[styles.bassText, bass === b && styles.bassTextOn]}>{b}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
  const segment = (compact: boolean) => (
    <View style={[styles.segment, compact && styles.segmentCompact]}>
      {(["degrees", "functions"] as const).map((t) => (
        <Pressable key={t} testID={`harmony-tab-${t}`} onPress={() => setTab(t)} style={[styles.segBtn, compact && styles.segBtnCompact, tab === t && styles.segBtnOn]}>
          <Text style={[styles.segText, compact && styles.segTextCompact, tab === t && styles.segTextOn]} numberOfLines={1}>
            {t === "degrees" ? (compact ? tr("Degrés") : tr("Les 7 degrés")) : tr("Fonctions")}
          </Text>
        </Pressable>
      ))}
    </View>
  );
  const playIcon = playing ? <Pause size={20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={20} color={colors.onBrandPrimary} weight="fill" />;
  // Stop (back to the start): shown while playing or paused, as in the exercises' bar.
  const stopBtn =
    playing || pz.paused ? (
      <Pressable testID="harmony-stop" onPress={pz.stopAll} hitSlop={6} style={({ pressed }) => [styles.stopRound, pressed && styles.pressed]} accessibilityLabel={tr("Stop")}>
        <Stop size={16} color={colors.onSurface} weight="fill" />
      </Pressable>
    ) : null;
  const playA11y = playing ? tr("Pause") : pz.paused ? tr("Reprendre") : null;
  const playLabel = tab === "degrees" ? tr("Écouter les 7 degrés") : tr("Écouter la progression");

  const tiles = (h: number) => (
    <View style={styles.tiles}>
      {chords.map((c, i) => {
        const f = FUNCTIONS[c.fn];
        const on = i === sel;
        return (
          <Pressable
            key={i}
            testID={`harmony-degree-${i}`}
            onPress={() => pickDegree(i)}
            style={({ pressed }) => [styles.tile, { height: h }, on && { backgroundColor: colors[f.bg], borderColor: colors[f.color], borderWidth: 2 }, pressed && styles.pressed]}
          >
            <Text style={[styles.tileRoman, { color: colors[f.color] }]} numberOfLines={1} adjustsFontSizeToFit>
              {c.roman}
            </Text>
            <Text style={styles.tileChord} numberOfLines={1} adjustsFontSizeToFit>
              {nameOfChord(c)}
            </Text>
            {tag(c.fn)}
          </Pressable>
        );
      })}
    </View>
  );
  const card = (
    <View style={[styles.card, { borderColor: colors[fn.color] }]}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>
          {shown.roman} · {nameOfChord(shown)}
        </Text>
        <Text style={[styles.fnName, { color: colors[fn.color] }]}>{tr(fn.name)}</Text>
      </View>
      <Text style={styles.muted}>
        {notesOf(shown.pcs)} · {tr("fondamentale sur la corde {n}", { n: v.bass })}
      </Text>
    </View>
  );
  const swaps = (
    <>
      <InfoNote style={styles.body}>{tr(fn.role)}</InfoNote>
      <View style={{ gap: spacing.sm }}>
        <Text style={styles.sectionTitle}>{tr("Interchangeable avec")}</Text>
        {same.map((c) => {
          const common = commonPcs(shown, c);
          return (
            <Pressable key={c.deg} testID={`harmony-swap-${c.deg}`} onPress={() => setSel(c.deg)} style={({ pressed }) => [styles.swap, pressed && styles.pressed]}>
              <View style={styles.swapHead}>
                <Text style={styles.swapChord}>
                  {c.roman} · {nameOfChord(c)}
                </Text>
                <Text style={[styles.swapCommon, { color: colors[fn.color] }]}>
                  {common.length === 1 ? tr("1 note commune") : tr("{n} notes communes", { n: common.length })} : {notesOf(common)}
                </Text>
              </View>
              <Text style={styles.swapWhy}>{tr(whyOf(shown.deg, c.deg))}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
  const families = (stacked: boolean) => (
    <View style={[styles.families, stacked && styles.familiesStacked]}>
      {FN_ORDER.map((f) => (
        <View key={f} style={[styles.family, { backgroundColor: colors[FUNCTIONS[f].bg], borderColor: colors[FUNCTIONS[f].color] }]}>
          <Text style={[styles.familyName, { color: colors[FUNCTIONS[f].color] }]} numberOfLines={1} adjustsFontSizeToFit>
            {tr(FUNCTIONS[f].name)}
            {stacked ? <Text style={styles.familyFeel}>{`  ${tr(FUNCTIONS[f].feel)}`}</Text> : null}
          </Text>
          {stacked ? null : <Text style={styles.familyFeel}>{tr(FUNCTIONS[f].feel)}</Text>}
          <View style={stacked ? styles.familyChordsRow : null}>
            {chords
              .filter((c) => c.fn === f)
              .map((c) => (
                <View key={c.deg} style={styles.familyRow}>
                  <Text style={styles.familyChord}>{nameOfChord(c)}</Text>
                  <Text style={styles.familyRoman}>{c.roman}</Text>
                </View>
              ))}
          </View>
        </View>
      ))}
    </View>
  );
  const principle = (
    <InfoNote style={styles.body}>
      {tr("Deux accords de la même fonction partagent 2 ou 3 notes : on peut remplacer l’un par l’autre sans casser la progression. C’est le principe des relatifs (VIm7 pour IΔ, IIm7 pour IVΔ) et du VIIø qui remplace V7.")}
    </InfoNote>
  );
  const slots = (h: number) => (
    <View style={styles.slots}>
      {prog.map((d, i) => {
        const c = chords[d];
        const f = FUNCTIONS[c.fn];
        const changed = d !== START[i];
        return (
          <Pressable
            key={i}
            testID={`harmony-slot-${i}`}
            onPress={() => tapSlot(i)}
            style={({ pressed }) => [styles.slot, { height: h, backgroundColor: colors[f.bg], borderColor: colors[f.color], borderWidth: changed ? 2 : 1 }, i === slot && styles.slotOn, pressed && styles.pressed]}
          >
            <Text style={styles.slotChord} numberOfLines={1} adjustsFontSizeToFit>
              {nameOfChord(c)}
            </Text>
            <Text style={styles.slotRoman}>{c.roman}</Text>
            {tag(c.fn)}
          </Pressable>
        );
      })}
    </View>
  );
  const progLine = <Text style={styles.progName}>{name ? tr(name) : prog.map((d) => chords[d].roman).join(" – ")}</Text>;
  const swapNote = <InfoNote style={styles.body}>{tr(SWAP_NOTE[lastFn])}</InfoNote>;
  const reset = (
    <Pressable
      testID="harmony-reset"
      onPress={() => {
        stop();
        setProg(START);
        setSlot(0);
        setLastFn("SD");
      }}
      style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
    >
      <ArrowClockwise size={14} color={colors.onSurface} weight="bold" />
      <Text style={styles.resetText}>{tr("Revenir à I – IV – V – I")}</Text>
    </Pressable>
  );
  const fretboard = (scale: number, rowH: number) => (
    <Fretboard
      fretScale={scale}
      rowH={rowH}
      degreeMap={NO_DEGREES}
      visibleLayers={NO_LAYERS}
      labelMode="degree"
      showNeutral={false}
      nameOf={nameOf}
      onNotePress={onNotePress}
      windowRange={neck.window}
      marks={neck.marks}
    />
  );
  const keyWheel = <KeyWheel visible={keyOpen} rootPc={keyPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setKeyPc} />;

  // ---------- Landscape: everything to choose on one line at the top, the neck on the left, the explanations on the side ----------
  if (landscape) {
    const { availW, bodyMargin } = landEdges(width, insets); // up to the safe area (1.116.5)
    // The neck is shortened (frets 0–12 on screen) to leave room for the degrees and the explanations on its right.
    const panelW = Math.round(Math.max(260, Math.min(460, availW * 0.46)));
    const leftW = availW - panelW - spacing.md;
    const bottomH = 44; // the settings bar
    const bodyH = height - insets.top - insets.bottom - 48 - spacing.xs - spacing.sm - bottomH;
    const rowH = Math.floor(Math.max(20, Math.min(32, (bodyH - spacing.sm - 26 - 24) / 6)));
    return (
      <InfoScope>
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="harmony-screen">
        <StudioBackground />
        <ExerciseHeader onTitle={theory.onTitle}
        title={tr("Les degrés de la gamme")}
        landTitle={tr("Les degrés")}
        onBack={onBack}
        backLabel={tr("Explorer")}
        landscape
        testID="harmony"
        right={
          <>
          {/* Only the key up here (on the left, after the title): the other settings are in the bar at the bottom. */}
          <View style={styles.keyLand}>{pills}</View>
          <View style={styles.transportPill}>
            <TransportButton testID="harmony-transport" bpm={tempo} min={TEMPO_MIN} max={TEMPO_MAX} onBpm={setTempo} loop={loop} onLoop={setLoop} metronome={metronome} onMetronome={setMetronome} count={count} groove={{ value: groove, onChange: setGroove, noneName: "Sans rythmique" }} />
            {stopBtn}
            <Pressable testID="harmony-play" onPress={play} style={({ pressed }) => [styles.playRound, styles.playRoundSmall, pressed && styles.pressed]} accessibilityLabel={playA11y ?? playLabel}>
              {playIcon}
            </Pressable>
          </View>
          </>
        }
        />
        <View style={[styles.bodyRow, { paddingBottom: spacing.xs, ...bodyMargin }]}>
          <View style={{ width: leftW, gap: spacing.sm }}>
            {fretboard(fitScale(leftW, 12), rowH)}
            <Text style={styles.muted} numberOfLines={1}>
              {shown.roman} · {nameOfChord(shown)} = {notesOf(shown.pcs)}
            </Text>
          </View>
          <ScrollView style={{ width: panelW }} contentContainerStyle={styles.panel} showsVerticalScrollIndicator={false} testID="harmony-panel">
            {tab === "degrees" ? (
              <>
                {tiles(52)}
                {card}
                {swaps}
              </>
            ) : (
              <>
                <Text style={styles.sectionTitle}>{tr("Essaie : touche un accord pour le remplacer")}</Text>
                {slots(56)}
                {progLine}
                {swapNote}
                {reset}
                {families(true)}
                {principle}
              </>
            )}
          </ScrollView>
        </View>
        {/* Settings at the bottom: Degrés / Fonctions, placement, bass string. */}
        <View style={[styles.bottomBar, { height: bottomH + insets.bottom, paddingBottom: insets.bottom, paddingRight: LANDSCAPE_NAV_W + spacing.md }]} testID="harmony-settings">
          <PillRow inset={false}>
            {segment(true)}
            {placementPicker}
            {bassPicker}
          </PillRow>
        </View>
        {keyWheel}
      </View>
      {theory.page}
    </InfoScope>
    );
  }

  // ---------- Portrait ----------
  return (
    <InfoScope>
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="harmony-screen">
      <StudioBackground />
      <ExerciseHeader onTitle={theory.onTitle} title={tr("Les degrés de la gamme")} onBack={onBack} backLabel={tr("Explorer")} landscape={false} testID="harmony" />
      <PillRow testID="harmony-pills">
        {pills}
        {placementPicker}
      </PillRow>
      <PillRow testID="harmony-bass">{bassPicker}</PillRow>
      {segment(false)}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {tab === "degrees" ? (
          <>
            {tiles(76)}
            {card}
          </>
        ) : (
          <>
            {families(false)}
            {principle}
            <View style={styles.tryBox}>
              <Text style={styles.sectionTitle}>{tr("Essaie : touche un accord pour le remplacer")}</Text>
              {slots(80)}
              {progLine}
              {swapNote}
              {reset}
            </View>
          </>
        )}
        <View style={styles.bleed}>{fretboard(1, 34)}</View>
        {tab === "degrees" ? swaps : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
        <View style={styles.playbar}>
          <View style={{ flex: 1, paddingLeft: spacing.sm }}>
            <Text style={styles.playTitle} numberOfLines={1}>
              {playLabel}
            </Text>
            <Text style={styles.playSub} numberOfLines={1}>
              {tab === "degrees" ? `I${sym("∆7")} → VII${sym("ø")} → I${sym("∆7")}` : tr("Les 4 accords à la suite")}
            </Text>
          </View>
          <LoopMetronome testID="harmony" loop={loop} onLoop={setLoop} metronome={metronome} onMetronome={setMetronome} />
          <PlayTempo testID="harmony-tempo" compact bpm={tempo} onBpm={setTempo} loop={loop} onLoop={setLoop} metronome={metronome} onMetronome={setMetronome} count={count} groove={{ value: groove, onChange: setGroove, noneName: "Sans rythmique" }} />
          {stopBtn}
          <Pressable testID="harmony-play" onPress={play} style={({ pressed }) => [styles.playRound, pressed && styles.pressed]} accessibilityLabel={playA11y ?? tr("Écouter")}>
            {playIcon}
          </Pressable>
        </View>
      </View>
      {keyWheel}
    </View>
      {theory.page}
    </InfoScope>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  keyLand: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center" },
  transportPill: { flexDirection: "row", alignItems: "center", gap: 4, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, flexShrink: 0 },
  segmentCompact: { marginHorizontal: 0, marginTop: 0, padding: 2, alignSelf: "flex-start" },
  segBtnCompact: { flexGrow: 0, flexShrink: 0, flexBasis: "auto", height: 26, paddingHorizontal: 8 },
  segTextCompact: { fontSize: 11 },
  bottomBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg },
  bodyRow: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  panel: { padding: spacing.sm, gap: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  familiesStacked: { flexDirection: "column", gap: 4 },
  familyChordsRow: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: 2 },
  playRoundSmall: { width: 40, height: 40, borderRadius: 20 },
  stopRound: { width: 38, height: 38, borderRadius: 19, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  bassBox: { height: 36, flexDirection: "row", alignItems: "center", gap: 3, paddingLeft: 3, paddingRight: 3, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary },
  bassLabel: { fontFamily: fonts.display, fontSize: 14, color: c.onSurface, marginLeft: 9, marginRight: 4 },
  bassBtn: { width: 30, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  choiceBtn: { height: 28, paddingHorizontal: 10, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  bassBtnOn: { backgroundColor: c.brandTertiary, borderColor: c.brandPrimary },
  bassText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "600", color: c.onSurfaceTertiary },
  bassTextOn: { color: c.onBrandTertiary, fontWeight: "700" },
  segment: { flexDirection: "row", marginHorizontal: spacing.lg, marginTop: spacing.xs, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  segBtn: { flex: 1, height: 32, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  segBtnOn: { backgroundColor: c.surfaceTertiary },
  segText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "500", color: c.onSurfaceTertiary },
  segTextOn: { fontWeight: "700", color: c.onSurface },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md },
  muted: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, lineHeight: 18 },
  body: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceSecondary, lineHeight: 19 },
  tiles: { flexDirection: "row", gap: 4 },
  tile: { flex: 1, minWidth: 0, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 2 },
  tileRoman: { fontFamily: fonts.display, fontSize: 13, fontWeight: "700" },
  tileChord: { fontFamily: fonts.display, fontSize: 12, fontWeight: "600", color: c.onSurface },
  tag: { fontFamily: fonts.text, fontSize: 9.5, fontWeight: "700", color: c.onBrandPrimary, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, overflow: "hidden" },
  card: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, backgroundColor: c.surfaceSecondary, gap: 4 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm, flexWrap: "wrap" },
  cardTitle: { fontFamily: fonts.display, fontSize: 20, fontWeight: "700", color: c.onSurface },
  fnName: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700" },
  bleed: { marginHorizontal: -spacing.lg },
  sectionTitle: { fontFamily: fonts.text, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", fontWeight: "600", color: c.onSurfaceTertiary },
  swap: { padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, gap: 4 },
  swapHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: spacing.sm, flexWrap: "wrap" },
  swapChord: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  swapCommon: { fontFamily: fonts.text, fontSize: 12, fontWeight: "600" },
  swapWhy: { fontFamily: fonts.text, fontSize: 12.5, color: c.onSurfaceTertiary, lineHeight: 18 },
  families: { flexDirection: "row", gap: 6 },
  family: { flex: 1, minWidth: 0, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, gap: 4 },
  familyName: { fontFamily: fonts.text, fontSize: 12, fontWeight: "700" },
  familyFeel: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary, lineHeight: 15 },
  familyRow: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  familyChord: { fontFamily: fonts.display, fontSize: 13, fontWeight: "700", color: c.onSurface },
  familyRoman: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  tryBox: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, gap: spacing.sm },
  slots: { flexDirection: "row", gap: 6 },
  slot: { flex: 1, minWidth: 0, borderRadius: radius.md, alignItems: "center", justifyContent: "center", gap: 3 },
  slotOn: { transform: [{ translateY: -2 }] },
  slotChord: { fontFamily: fonts.display, fontSize: 17, fontWeight: "700", color: c.onSurface },
  slotRoman: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceSecondary },
  progName: { fontFamily: fonts.display, fontSize: 14, fontWeight: "600", color: c.brandText },
  reset: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: spacing.md, borderRadius: 17, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary },
  resetText: { fontFamily: fonts.text, fontSize: 12, fontWeight: "600", color: c.onSurface },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  playTitle: { fontFamily: fonts.text, fontSize: 14, fontWeight: "600", color: c.onSurface },
  playSub: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  playRound: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.85 },
}));
