import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Play, Repeat, Stop } from "phosphor-react-native";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Fretboard, fitScale } from "@/src/components/Fretboard";
import { KeyWheel } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { StudioBackground } from "@/src/components/StudioBackground";
import { playChordNotes, playNote, stopChordNotes } from "@/src/audio/sampler";
import { mixNoteInto, pcmRate } from "@/src/audio/render";
import { positionLadder } from "@/src/music/exercises";
import { RATE as PAD_RATE, playPads, synthPads, type PadPlayback } from "@/src/audio/pad";
import { addMetronome, renderSwing, withCountIn } from "@/src/audio/backing";
import { grooveHits, tonesOf } from "@/src/audio/groove";
import { GroovePicker, grooveLabel, type GrooveValue } from "@/src/components/GroovePicker";
import { mixLevels } from "@/src/audio/mix";
import { PlayTempo } from "@/src/components/PlayTempo";
import { resumeWebAudio } from "@/src/audio/webAudio";
import {
  BARS,
  COMPS,
  MODES_BRIGHT,
  ORDERS,
  RELATIVE,
  SHOWS,
  TONICS,
  changedDegrees,
  formulaOf,
  modeRootOf,
  runOf,
  tonicLine,
  type Comp,
  type ModeOrder,
  type ModeStep,
  type Show,
  type Tonic,
} from "@/src/music/modes";
import { boxVariant, buildDegreeMap, cellKey, hasFullSecond, formulaDegrees, pcOf, scaleBoxes, SCALES, TUNING, type BoxWindow, type DegreeKey } from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useFormulaNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okGroove, okPc, okTempo, oneOf } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";

const TEMPOS = [70, 80, 90, 100, 120];
const pretty = (l: string) => l.replace(/^b/, "♭");
const CHORD_TONES = new Set<DegreeKey>(["root", "third", "fifth", "seventh"]);
const ROOT_ONLY = new Set<DegreeKey>(["root"]);
const MAJOR = SCALES.find((f) => f.id === "major")!;

/**
 * S’exercer › Modes › Les modes sur une tonique: the 7 modes of the major scale on one root, each over its chord
 * (4 bars by default), the note that changes ringed on the neck, an accompaniment in a loop. Mockups 50 to 52.
 */
export function ModesScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  const [rootPc, setRootPc] = usePref<number>(SHARED, "key", 0, okPc); // C
  const [keyOpen, setKeyOpen] = useState(false);
  const [order, setOrder] = usePref<ModeOrder>("modes", "order", "scale", oneOf<ModeOrder>(["bright", "scale", "random"]));
  const [bars, setBars] = usePref<number>("modes", "bars", 4, (n) => n >= 1 && n <= 8);
  const [comp, setComp] = usePref<Comp>("modes", "comp", "chord", oneOf<Comp>(["chord", "bass", "none"]));
  const [show, setShow] = usePref<Show>("modes", "show", "change", oneOf<Show>(["change", "chord", "scale"]));
  // Tonic: fixed (parallel modes, the notes change) or following the degrees (relative modes: same notes, the centre
  // moves). In relative modes the guitar can play a line through the position from each new tonic (tonicLine).
  const [tonic, setTonic] = usePref<Tonic>("modes", "tonic", "fixed", oneOf<Tonic>(["fixed", "relative"]));
  const [guitarLine, setGuitarLine] = usePref("modes", "guitar", true);
  const relative = tonic === "relative";
  const withLine = guitarLine; // relative or fixed: the guitar plays the position from the tonic
  const [sheetOpen, setSheetOpen] = useState(false);
  const [run, setRun] = useState<ModeStep[]>(MODES_BRIGHT);
  const [at, setAt] = useState(0);
  const [bar, setBar] = useState(0); // within the mode, 0-based
  const [playedCell, setPlayedCell] = useState<{ string: number; fret: number } | null>(null); // the guitar's note now
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [loop, setLoop] = usePref("modes", "loop", true);
  const [tempo, setTempo] = usePref("modes", "tempo", settings.startTempo, okTempo);
  const [metronome, setMetronome] = usePref("modes", "metronome", settings.startMetronome);
  // FS-67: Rock or Jazz under the modes (or the synth pad: « Nappe »), as in the other exercises.
  const [groove, setGroove] = usePref<GrooveValue>("modes", "groove", { style: settings.startGroove, guitar: true }, okGroove);
  const [count, setCount] = useState<number | null>(null); // the count-in beat
  const [posStep, setPosStep] = useState<number | null>(null); // null: the position with the root on the low E
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => setRun(runOf(order)), [order]);
  const cur = run[at] ?? run[0];
  const prev = at > 0 ? run[at - 1] : null;
  const formula = formulaOf(cur.id);
  const modeRoot = modeRootOf(rootPc, cur.id, tonic); // the centre of the mode being played
  const nameOf = useFormulaNames(modeRoot, formula); // the notes spelled as in the mode (C phrygien : D♭ E♭ A♭ B♭) (M1)
  const changed = useMemo(() => (relative ? [] : changedDegrees(prev, cur)), [prev, cur, relative]);
  const chordName = (m: ModeStep) => `${nameOf(modeRootOf(rootPc, m.id, tonic))}${sym(m.chord)}`;

  // The position: one of the major scale's (Pos. 1–5, numbered as everywhere else), as 1/2 and, where it fits on the
  // neck, 2/2 an octave away — all in the order of the neck (arrows). A 1/2 cut by the nut thus has its full 2/2.
  // Each mode is shown in its own box closest to it, so the hand stays in place and only the notes that change move.
  const majorBoxes = useMemo(() => scaleBoxes(rootPc, MAJOR, true), [rootPc, settings.fretCount]);
  const posSteps = useMemo(() => {
    const out: { p: number; v: number; two: boolean; box: BoxWindow }[] = [];
    majorBoxes.forEach((b, p) => {
      const two = hasFullSecond(b, settings.fretCount);
      out.push({ p, v: 0, two, box: b });
      if (two) out.push({ p, v: 1, two, box: boxVariant(b, 1) });
    });
    return out.sort((a, b) => a.box.min - b.box.min || a.p - b.p);
  }, [majorBoxes, settings.fretCount]);
  // By default, the position whose tonic sits on the low E string (index 5) under the first finger: of the boxes holding
  // that root, the one where it is lowest in the box (C: 7–10, G: 2–5), then the lowest on the neck.
  const lowEIdx = useMemo(() => {
    const f0 = (((rootPc - TUNING[5]) % 12) + 12) % 12;
    let best = -1;
    let bestGap = Infinity;
    posSteps.forEach(({ box: b }, i) => {
      [f0, f0 + 12, f0 + 24].forEach((f) => {
        const has = b.cells ? b.cells.has(cellKey(5, f)) : b.min <= f && f <= b.max;
        if (has && f - b.min < bestGap) {
          best = i;
          bestGap = f - b.min;
        }
      });
    });
    return best >= 0 ? best : 0;
  }, [posSteps, rootPc]);
  useEffect(() => setPosStep(null), [rootPc]);
  const pIdx = Math.max(0, Math.min(posStep ?? lowEIdx, posSteps.length - 1));
  const step = posSteps[pIdx];
  const base = step?.box;
  /** The position of a mode: relative, the major scale's (the same notes); fixed, the mode's own box closest to it. */
  const windowOf = (id: ModeStep["id"]): BoxWindow | null => {
    if (!base) return null;
    if (relative) return base;
    const boxes = scaleBoxes(rootPc, formulaOf(id), true).flatMap((b) => (hasFullSecond(b, settings.fretCount) ? [b, boxVariant(b, 1)] : [b]));
    const centre = (b: BoxWindow) => (b.min + b.max) / 2;
    return boxes.reduce((best, b) => (Math.abs(centre(b) - centre(base)) < Math.abs(centre(best) - centre(base)) ? b : best), boxes[0]);
  };
  const windowRange = useMemo(() => windowOf(cur.id), [rootPc, cur.id, base, settings.fretCount, relative]); // eslint-disable-line react-hooks/exhaustive-deps
  const degreeMap = useMemo(() => buildDegreeMap(modeRoot, formula), [modeRoot, formula]);
  // The guitar's line for each mode of the run (relative modes) and how many bars each mode lasts (the line's length).
  /** The guitar's line of a mode: from its tonic through its position (the mode's own notes). */
  const lineOf = (m: ModeStep): [number, number][] => {
    const w = windowOf(m.id);
    if (!withLine || !w) return [];
    const r = modeRootOf(rootPc, m.id, tonic);
    return tonicLine(positionLadder(r, formulaOf(m.id), w).map((x) => x.midi), r);
  };
  /** Where each note of a mode's line is played: midi → its place in the position (to light it up). */
  const cellsOf = (m: ModeStep): Map<number, { string: number; fret: number }> => {
    const w = windowOf(m.id);
    const out = new Map<number, { string: number; fret: number }>();
    if (!w) return out;
    positionLadder(modeRootOf(rootPc, m.id, tonic), formulaOf(m.id), w).forEach((x) => x.loc && out.set(x.midi, { string: x.loc.string, fret: x.loc.fret }));
    return out;
  };
  const lines = useMemo(() => run.map(lineOf), [run, withLine, rootPc, tonic, base, relative, settings.fretCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const stepBars = useMemo(() => lines.map((l) => Math.max(bars, Math.ceil(l.reduce((t, x) => t + x[1], 0) / 4))), [lines, bars]);
  const barsBefore = (i: number) => stepBars.slice(0, i).reduce((t, b) => t + b, 0);
  const visibleLayers = useMemo(() => new Set(formulaDegrees(formula)), [formula]);
  const changedPcs = useMemo(() => new Set(changed.map((i) => pcOf(rootPc + formula.intervals[i].semi))), [changed, rootPc, formula]);
  const ringCells = useMemo(() => {
    if (show === "scale" || !windowRange?.cells) return null;
    const out = new Set<string>();
    windowRange.cells.forEach((k) => {
      const [s, f] = k.split(":").map(Number);
      if (changedPcs.has(pcOf(TUNING[s] + f))) out.add(cellKey(s, f));
    });
    return out.size ? out : null;
  }, [windowRange, changedPcs, show]);

  // ---------- sound: synth pads (chord + bass), synthesized ahead for the whole run, in a loop ----------
  const pad = useRef<PadPlayback | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const token = useRef(0); // a newer start / stop cancels a run still being prepared
  const [preparing, setPreparing] = useState(false);
  const stop = () => {
    token.current += 1;
    pad.current?.stop();
    pad.current = null;
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopChordNotes();
    setPreparing(false);
    setPlaying(false);
    setCount(null);
    setPlayedCell(null);
  };
  useEffect(
    () => () => {
      token.current += 1;
      pad.current?.stop();
      if (poll.current) clearInterval(poll.current);
      timers.current.forEach(clearTimeout);
    },
    [],
  );
  useEffect(stop, [rootPc, order, bars, comp, tempo, tonic, guitarLine, pIdx, metronome, groove]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Plays the run from mode `from`; at the end, loops from the first mode (a new draw in random order). */
  const startRun = async (steps: ModeStep[], from: number, first = true) => {
    const my = ++token.current;
    const beat = 60000 / tempo;
    const part = steps.slice(from);
    // Each mode: its own length (relative modes with the guitar: the line decides, at least `bars` bars).
    const partLines = part.map(lineOf);
    const partBars = partLines.map((l) => Math.max(bars, Math.ceil(l.reduce((t, x) => t + x[1], 0) / 4)));
    const segs = partBars.map((b) => b * 4 * beat);
    const starts: number[] = [];
    let durationMs = 0;
    segs.forEach((sg) => {
      starts.push(durationMs);
      durationMs += sg;
    });
    const follow = (posMs: () => number) => {
      if (poll.current) clearInterval(poll.current);
      poll.current = setInterval(() => {
        const raw = posMs();
        if (raw < preMs) {
          setCount((Math.floor(raw / beat) % 4) + 1); // the count-in
          return;
        }
        if (preMs) setCount(null);
        const t = raw - preMs;
        let i = 0;
        while (i + 1 < starts.length && starts[i + 1] <= t) i++;
        setAt(from + i);
        setBar(Math.min(partBars[i] - 1, Math.floor((t - starts[i]) / (4 * beat))));
        // The note the guitar plays now, lit up on the neck.
        let n = -1;
        while (n + 1 < notes.length && notes[n + 1][1] <= t) n++;
        const cell = n >= 0 && t < notes[n][1] + notes[n][2] ? noteCells[n] : null;
        setPlayedCell((prev) => (prev?.string === cell?.string && prev?.fret === cell?.fret ? prev : cell));
      }, 50);
    };
    const onEnd = () => {
      if (my !== token.current) return;
      if (!loop) return stop();
      const next = order === "random" ? runOf("random") : steps;
      setRun(next);
      startRun(next, 0, false);
    };
    // The guitar line, as notes: [midi, start ms, length ms].
    const notes: [number, number, number][] = [];
    const noteCells: ({ string: number; fret: number } | null)[] = [];
    partLines.forEach((l, k) => {
      const cells = cellsOf(part[k]);
      let b = 0;
      l.forEach(([m, d], j) => {
        // The last tonic rings to the end of the mode's bars (the next mode starts on a bar).
        if (j === l.length - 1) d = Math.max(d, partBars[k] * 4 - b);
        notes.push([m, starts[k] + b * beat, d * beat]);
        noteCells.push(cells.get(m) ?? null);
        b += d;
      });
    });
    const countBars = first ? settings.countIn : 0;
    let preMs = 0;
    if (groove.style === "none" && comp === "none" && !notes.length && !metronome && !countBars) {
      // No sound: the screen still follows the tempo.
      const t0 = Date.now();
      follow(() => Date.now() - t0);
      timers.current.push(setTimeout(onEnd, durationMs));
      return;
    }
    setPreparing(true);
    await new Promise((r) => setTimeout(r, 30)); // let the screen show « Préparation… »
    if (my !== token.current) return;
    const samplesRate = pcmRate(); // iOS / Android: the guitar is mixed into the same sound
    const live: { midi: number; at: number }[] = []; // web: the guitar played live, on the same clock
    let mix: Float32Array;
    let rate: number | undefined;
    if (groove.style !== "none") {
      // FS-67: a groove (Rock, Jazz) under the modes — bass and drums, and the guitar comping each mode's chord.
      const chords = part.map((m, k) => {
        const r = modeRootOf(rootPc, m.id, tonic);
        let chordRoot = 48 + r;
        if (chordRoot < 52) chordRoot += 12;
        const beats = partBars[k] * 4;
        return {
          root: pcOf(r),
          tones: tonesOf(pcOf(r), m.tones.map((t) => pcOf(r + t))),
          beats,
          hits: grooveHits(groove.style as "rock" | "jazz", beats),
          comp: groove.guitar ? m.tones.slice(0, 4).map((t) => chordRoot + t).sort((a, b) => a - b) : null,
        };
      });
      const r = renderSwing({ style: groove.style === "rock" ? "rock" : "swing", chords, tempo, metronome, volume: settings.volume, countIn: countBars });
      mix = r.mix;
      rate = r.rate;
      preMs = r.countInMs;
      if (!r.guitarMixed) chords.forEach((c, k) => c.comp && c.hits.forEach(([a]) => c.comp!.forEach((m, s) => live.push({ midi: m, at: preMs + starts[k] + a * beat + s * 18 }))));
      const lineGain = 0.55 * settings.volume * mixLevels.guitar; // the line over the comping
      if (samplesRate) notes.forEach(([m, t, d]) => mixNoteInto(mix, m, Math.round(((preMs + t) * samplesRate) / 1000), lineGain, Math.round((d * samplesRate) / 1000)));
    } else {
    rate = notes.length && samplesRate ? samplesRate : undefined;
    const pads = synthPads(
      part.map((m, k) => {
        const r = modeRootOf(rootPc, m.id, tonic);
        let chordRoot = 48 + r;
        if (chordRoot < 52) chordRoot += 12; // E3…D♯4: the pad sits under the guitar
        return { bass: comp === "none" ? null : 36 + r, notes: comp === "chord" ? m.tones.map((t) => chordRoot + t) : [], ms: segs[k] };
      }),
      comp === "none" ? 0 : settings.volume,
      rate,
    );
    if (rate) notes.forEach(([m, t, d]) => mixNoteInto(pads, m, Math.round((t * rate!) / 1000), 0.7 * settings.volume * mixLevels.guitar, Math.round((d * rate!) / 1000)));
    // The metronome and the count-in (E2), in the sound: they cannot drift. The count-in: first pass only.
    if (metronome) addMetronome(pads, rate ?? PAD_RATE, beat, settings.volume);
    const counted = withCountIn(pads, rate ?? PAD_RATE, beat, countBars, settings.volume);
    mix = counted.mix;
    preMs = counted.preMs;
    }
    if (notes.length && !(samplesRate && (rate === samplesRate))) notes.forEach(([m, t]) => live.push({ midi: m, at: preMs + t }));
    // The whole run from the start, looping, and the same each time: the player loops it itself (no gap). On the web
    // the guitar is played live, so each pass is started again.
    const nativeLoop = loop && from === 0 && order !== "random" && !live.length && !preMs;
    const p = await playPads(mix, nativeLoop, onEnd, rate);
    if (my !== token.current) {
      p?.stop();
      return;
    }
    setPreparing(false);
    if (!p) return stop();
    pad.current?.stop();
    pad.current = p;
    if (live.length) playChordNotes(live, settings.volume * 0.85);
    follow(() => (nativeLoop ? p.positionMs() % durationMs : p.positionMs()));
  };
  const play = () => {
    if (playing) return stop();
    resumeWebAudio();
    setPlaying(true);
    startRun(run, at);
  };
  const pick = (i: number) => {
    stop();
    setAt(i);
    setBar(0);
  };
  const onNotePress = (midi: number) => {
    resumeWebAudio();
    playNote(midi, settings.volume);
  };

  // ---------- pieces ----------
  const orderMeta = ORDERS.find((o) => o.id === order)!;
  const settingsLabel = `${order === "bright" ? tr("Clair → sombre") : tr(orderMeta.name)} · ${tr("{n} mes.", { n: bars })}`;
  const keyPill = <Pill testID="pill-key" label={relative ? tr("Gamme de {k}", { k: nameOf(rootPc) }) : nameOf(rootPc)} accent onPress={() => setKeyOpen(true)} />;
  const orderHint = relative
    ? order === "scale"
      ? tr("I → VII : C Ionien, D Dorien, E Phrygien, F Lydien, G Mixolydien, A Éolien, B Locrien (en C).")
      : order === "bright"
        ? tr("Du plus clair au plus sombre : IV (Lydien), I, V, II, VI, III, VII (Locrien).")
        : tr("Un degré tiré au sort à chaque accord : pour reconnaître la couleur sans s’y attendre.")
    : tr(orderMeta.hint);
  const settingsPill = <Pill testID="pill-modes-settings" label={settingsLabel} onPress={() => setSheetOpen(true)} />;
  const playBtn = (small: boolean) => (
    <Pressable testID="modes-play" onPress={play} style={({ pressed }) => [styles.playRound, small && styles.playSmall, pressed && styles.pressed]} accessibilityLabel={playing ? tr("Arrêter") : tr("Écouter")}>
      {playing ? <Stop size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={small ? 18 : 20} color={colors.onBrandPrimary} weight="fill" />}
    </Pressable>
  );
  const current = (
    <View style={styles.curRow}>
      <Text style={styles.curChord} numberOfLines={1}>
        {chordName(cur)} <Text style={styles.curMode}>{tr(cur.name)}</Text>
      </Text>
      <Text style={styles.barText}>{tr("Mesure {n} / {t}", { n: barsBefore(at) + bar + 1, t: barsBefore(run.length) })}</Text>
    </View>
  );
  const fretboard = (scale: number, rowH: number) => (
    <View>
      <Fretboard
        fretScale={scale}
        rowH={rowH}
        degreeMap={degreeMap}
        visibleLayers={visibleLayers}
        coloredLayers={show === "chord" ? CHORD_TONES : ROOT_ONLY}
        windowRange={windowRange}
        nextCells={ringCells}
        labelMode="degree"
        showNeutral={false}
        nameOf={nameOf}
        activeMidi={playedCell}
        onNotePress={onNotePress}
      />
      {step ? (
        <NeckArrows
          label={step.two ? `Pos. ${step.p + 1} · ${step.v + 1}/2` : `Pos. ${step.p + 1}`}
          onPrev={() => setPosStep(Math.max(0, pIdx - 1))}
          onNext={() => setPosStep(Math.min(posSteps.length - 1, pIdx + 1))}
          hasPrev={pIdx > 0}
          hasNext={pIdx < posSteps.length - 1}
          testID="modes-position-arrows"
        />
      ) : null}
    </View>
  );
  const formulaRow = (
    <View style={styles.formula}>
      {formula.intervals.map((iv, i) => (
        <View key={i} style={[styles.deg, i === 0 && styles.degRoot, changed.includes(i) && styles.degChanged]}>
          <Text style={[styles.degText, i === 0 && styles.degTextRoot, changed.includes(i) && styles.degTextChanged]}>{pretty(iv.label)}</Text>
        </View>
      ))}
    </View>
  );
  const changeText = relative ? (
    <Text style={styles.explain}>
      <Text style={styles.explainHead}>
        {tr("Même gamme de {k}, centrée sur {c} (degré {r}).", { k: nameOf(rootPc), c: nameOf(modeRoot), r: RELATIVE[cur.id].roman })}{" "}
      </Text>
      {tr(RELATIVE[cur.id].color)}
    </Text>
  ) : order === "bright" ? (
      <Text style={styles.explain}>
        <Text style={styles.explainHead}>{tr(cur.change)} </Text>
        {tr(cur.text)}
      </Text>
    ) : (
      <Text style={styles.explain}>
        {prev ? (
          <>
            <Text style={styles.explainHead}>{tr("Par rapport au {m} :", { m: tr(prev.name) })} </Text>
            {changed.map((i) => `${pretty(formulaOf(prev.id).intervals[i].label)} → ${pretty(formula.intervals[i].label)}`).join(", ") || tr("aucune note ne change")}
          </>
        ) : (
          tr(orderMeta.hint)
        )}
      </Text>
  );
  const timeline = (column: boolean) => (
    <View style={column ? styles.timelineCol : styles.timeline}>
      {run.map((m, i) => {
        const on = i === at;
        return (
          <Pressable key={`${m.id}-${i}`} testID={`modes-step-${i}`} onPress={() => pick(i)} style={({ pressed }) => [column ? styles.stepRow : styles.step, on && styles.stepOn, pressed && styles.pressed]}>
            <Text style={[styles.stepChord, column && styles.stepChordRow]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {chordName(m)}
            </Text>
            <Text style={styles.stepMode} numberOfLines={1}>
              {column ? tr(m.name) : `${tr(m.name).slice(0, 4)}.`}
            </Text>
            {column ? null : (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: i < at ? "100%" : on ? `${((bar + 1) / (stepBars[i] ?? bars)) * 100}%` : "0%" }]} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
  const sheet = (
    <Sheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title={tr("Réglages de l’exercice")} testID="modes-settings">
      <SectionLabel>{tr("Tonique")}</SectionLabel>
      <ChipRow testID="modes-tonic">
        {TONICS.map((t) => (
          <Chip key={t.id} testID={`modes-tonic-${t.id}`} label={tr(t.name)} selected={tonic === t.id} onPress={() => setTonic(t.id)} />
        ))}
      </ChipRow>
      <Text style={styles.hint}>{tr(TONICS.find((t) => t.id === tonic)!.hint)}</Text>
      <>
          <SectionLabel>{tr("Guitare")}</SectionLabel>
          <ChipRow testID="modes-line">
            <Chip testID="modes-line-on" label={tr("Joue la position depuis la tonique")} selected={guitarLine} onPress={() => setGuitarLine(true)} />
            <Chip testID="modes-line-off" label={tr("Sans guitare")} selected={!guitarLine} onPress={() => setGuitarLine(false)} />
          </ChipRow>
          <Text style={styles.hint}>
            {tr("Depuis la tonique la plus grave : on monte jusqu’en haut de la position, on redescend jusqu’en bas et on revient à la tonique. Chaque tonique sonne un temps puis est rejouée. Les mesures s’allongent si la ligne le demande.")}
          </Text>
      </>
      <SectionLabel>{tr("Ordre des modes")}</SectionLabel>
      <ChipRow testID="modes-order">
        {ORDERS.map((o) => (
          <Chip key={o.id} testID={`modes-order-${o.id}`} label={tr(o.name)} selected={order === o.id} onPress={() => setOrder(o.id)} />
        ))}
      </ChipRow>
      <Text style={styles.hint}>{orderHint}</Text>
      <SectionLabel>{tr("Mesures par accord")}</SectionLabel>
      <ChipRow testID="modes-bars">
        {BARS.map((n) => (
          <Chip key={n} testID={`modes-bars-${n}`} label={String(n)} selected={bars === n} onPress={() => setBars(n)} />
        ))}
      </ChipRow>
      <SectionLabel>{tr("Accompagnement")}</SectionLabel>
      <ChipRow testID="modes-comp">
        {COMPS.map((c) => (
          <Chip key={c.id} testID={`modes-comp-${c.id}`} label={tr(c.name)} selected={comp === c.id} onPress={() => setComp(c.id)} />
        ))}
      </ChipRow>
      <SectionLabel>{tr("Sur le manche")}</SectionLabel>
      <ChipRow testID="modes-show">
        {SHOWS.map((s) => (
          <Chip key={s.id} testID={`modes-show-${s.id}`} label={tr(s.name)} selected={show === s.id} onPress={() => setShow(s.id)} />
        ))}
      </ChipRow>
      <Text style={styles.hint}>{tr(SHOWS.find((s) => s.id === show)!.hint)}</Text>
    </Sheet>
  );
  const back = (
    <Pressable testID="modes-back" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("S’exercer")} hitSlop={6}>
      <CaretLeft size={20} color={colors.onSurface} weight="bold" />
    </Pressable>
  );
  const transport = (
    <View style={styles.transport}>
      <Pressable testID="modes-loop" onPress={() => setLoop(!loop)} style={[styles.smallBtn, loop && styles.smallBtnOn]} accessibilityLabel={tr("Boucle")}>
        <Repeat size={18} color={loop ? colors.brandPrimary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <PlayTempo
        testID="modes-tempo"
        compact={landscape}
        bpm={tempo}
        onBpm={setTempo}
        loop={loop}
        onLoop={setLoop}
        metronome={metronome}
        onMetronome={setMetronome}
        count={count}
        sub={preparing ? tr("Préparation…") : groove.style !== "none" ? grooveLabel(groove) : comp === "none" ? tr(COMPS.find((c) => c.id === comp)!.name) : tr("Nappe de synthé")}
      />
      <GroovePicker value={groove} onChange={setGroove} noneName="Nappe" testID="modes-groove" variant={landscape ? "compact" : "button"} />
    </View>
  );

  // ---------- landscape: the neck on 2/3, the 7 chords on the right ----------
  if (landscape) {
    const availW = width - insets.left - insets.right - 2 * spacing.lg;
    const sideW = Math.round(Math.max(230, availW * 0.3));
    const leftW = availW - sideW - spacing.md;
    return (
      <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="modes-screen">
        <StudioBackground />
        <View style={[styles.header, styles.headerLand, { paddingTop: insets.top + spacing.xs, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
          {back}
          <Text style={[styles.title, styles.titleLand]} numberOfLines={1}>
            {tr("Les modes sur une tonique")}
          </Text>
          <View style={{ flex: 1 }} />
          {transport}
          {playBtn(true)}
        </View>
        <View style={[styles.body, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={{ width: leftW, gap: spacing.sm }}>
            {current}
            {fretboard(fitScale(leftW, 12), 26)}
            {formulaRow}
            {/* The key and the settings, under the degrees. */}
            <View style={styles.sidePills}>
              {keyPill}
              {settingsPill}
            </View>
          </View>
          <ScrollView style={{ width: sideW }} contentContainerStyle={{ gap: spacing.sm }} showsVerticalScrollIndicator={false}>
            {timeline(true)}
            {changeText}
          </ScrollView>
        </View>
        <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />
        {sheet}
      </View>
    );
  }

  // ---------- portrait ----------
  return (
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="modes-screen">
      <StudioBackground />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {back}
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {tr("Les modes sur une tonique")}
        </Text>
      </View>
      <PillRow testID="modes-pills">
        {keyPill}
        {settingsPill}
      </PillRow>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {timeline(false)}
        {current}
        <View style={styles.bleed}>{fretboard(1, 30)}</View>
        {formulaRow}
        {changeText}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: (usesNativeTabs ? insets.bottom : 0) + spacing.sm }]}>
        <View style={styles.playbar}>
          {transport}
          <View style={{ flex: 1 }} />
          {playBtn(false)}
        </View>
      </View>
      <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />
      {sheet}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md, minHeight: 48 },
  headerLand: { gap: spacing.sm, paddingBottom: spacing.xs },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 21, fontWeight: "700", color: c.onSurface },
  titleLand: { flexGrow: 0, flexShrink: 1, flexBasis: "auto", fontSize: 16 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.sm },
  bleed: { marginHorizontal: -spacing.lg },
  body: { flex: 1, flexDirection: "row", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  timeline: { flexDirection: "row", gap: 4 },
  timelineCol: { gap: 4 },
  sidePills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  step: { flex: 1, minWidth: 0, height: 60, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  stepRow: { height: 30, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.sm },
  stepOn: { borderColor: c.brandPrimary, borderWidth: 2, backgroundColor: "#2A2215" },
  stepChord: { fontFamily: fonts.text, fontSize: 11, fontWeight: "700", color: c.onSurface },
  stepChordRow: { fontSize: 12.5 },
  stepMode: { fontFamily: fonts.text, fontSize: 10, color: c.onSurfaceTertiary },
  progressTrack: { width: "80%", height: 3, borderRadius: 2, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressFill: { height: 3, backgroundColor: c.brandPrimary },
  curRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  curChord: { flexShrink: 1, fontFamily: fonts.display, fontSize: 22, fontWeight: "700", color: c.onSurface },
  curMode: { fontFamily: fonts.text, fontSize: 15, fontWeight: "600", color: c.brandPrimary },
  barText: { fontFamily: fonts.text, fontSize: 12, fontWeight: "600", color: c.onSurfaceTertiary, fontVariant: ["tabular-nums"] },
  formula: { flexDirection: "row", gap: 4 },
  deg: { flex: 1, height: 30, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  degRoot: { borderColor: "#5C4518", backgroundColor: "#2A2215" },
  degChanged: { borderColor: "#2DD4BF", backgroundColor: "#0E2A27" },
  degText: { fontFamily: fonts.text, fontSize: 13, fontWeight: "700", color: c.onSurfaceSecondary },
  degTextRoot: { color: c.brandPrimary },
  degTextChanged: { color: "#2DD4BF" },
  explain: { fontFamily: fonts.text, fontSize: 13, lineHeight: 19, color: c.onSurfaceSecondary, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary },
  explainHead: { fontWeight: "700", color: "#2DD4BF" },
  hint: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary, lineHeight: 17, paddingHorizontal: spacing.lg },
  bottom: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(28,30,36,0.80)" },
  transport: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  smallBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  smallBtnOn: { borderColor: c.brandPrimary },
  tempoBox: { paddingHorizontal: spacing.sm },
  tempoText: { fontFamily: fonts.display, fontSize: 15, fontWeight: "700", color: c.onSurface },
  tempoSub: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary },
  playRound: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  playSmall: { width: 40, height: 40, borderRadius: 20 },
  pressed: { opacity: 0.85 },
}));
