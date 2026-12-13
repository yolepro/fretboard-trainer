import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useKeepAwakeWhile } from "@/src/keepAwake";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { resumeWebAudio, stopWebNotes, webAudioScheduling } from "@/src/audio/webAudio";
import { MAJOR, PAIR_FORMULA, PAIR_STYLES, pairRoots, pairSequence, type PairStyle } from "@/src/music/triadPairs";
import { TempoButton } from "@/src/components/TempoSheet";
import { KeyButton, KeySplit, KeyWheel, KeyWheelView, useSheetWheelSize } from "@/src/components/KeyWheel";
import { NeckArrows } from "@/src/components/NeckArrows";
import { ExerciseLibrary, PRESETS, type ExercisePreset } from "@/src/components/ExerciseLibrary";
import { noteOpened, useOpenRequest } from "@/src/resume";
import { shortName } from "@/src/music/shortNames";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { ARP_SHAPES, ARP_TYPES, arpFormula, arpGroupsUpDown, arpTwoStringGroups, arpRoutes, arpShapePlacements, arpUpDown, arpWindow, type ArpNote, type ArpTypeId } from "@/src/music/arpeggios";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { CaretDown, CaretLeft, Metronome, Pause, Play, Repeat, Stop } from "phosphor-react-native";

import { Fretboard, fitScale } from "@/src/components/Fretboard";
import { ScalePicker } from "@/src/components/ScalePicker";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Score, useScore } from "@/src/components/Score";
import { StudioBackground } from "@/src/components/StudioBackground";
import { SheetButton, InfoNote, InfoScope, useInfoShown } from "@/src/components/ExerciseFrame";
import { TheoryScreen } from "@/src/help/TheoryScreen";
import { Tour } from "@/src/help/Tour";
import { tourRef } from "@/src/help/tourTargets";
import { hasTheory } from "@/src/help/theory";
import { playClick, playNote, preloadClicks, preloadNotes, initAudio } from "@/src/audio/sampler";
import { runSequence } from "@/src/audio/sequencer";
import { playRendered, prerender, renderedPlayback, type RenderSpec } from "@/src/audio/render";
import {
  BROKEN_PATTERNS,
  EXTENTS,
  MIN_BPM,
  buildExercise,
  buildHorizontalGroups,
  defOf,
  defaultBpmFor,
  exerciseAllowed,
  maxBpmFor,
  patternName,
  pulseOf,
  positionLadder,
  routeWindow,
  stringCountsFor,
  stringSetsFor,
  type Extent,
  type ExerciseId,
} from "@/src/music/exercises";
import {
  DEGREE_META,
  SCALES,
  boxVariant,
  hasFullSecond,
  cellKey,
  buildDegreeMap,
  degreeKeyFromNum,
  formulaDegrees,
  octaveOf,
  pcOf,
  scaleBoxes,
  TUNING,
  type DegreeKey,
} from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useFormulaNames, useChordSym } from "@/src/settings";
import { SHARED, usePref, okPc, okTempo } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";
import { GuidesScreen } from "@/src/screens/GuidesScreen";
import { ShellsScreen } from "@/src/screens/ShellsScreen";
import { ModesScreen } from "@/src/screens/ModesScreen";
import { ImproScreen } from "@/src/screens/ImproScreen";
import { useTabReset } from "@/src/tabNav";
import { FINGER_LEGEND, fingerLabel, pickSequence, placedNotes, scaleFingering, type PickMode } from "@/src/music/fingering";

const LANDSCAPE_ROW_MIN = 22;

// Note values per notes-per-beat of the exercise: [slow pace, normal pace].
const PACE_NOTES: Record<number, [string, string]> = { 2: ["noires", "croches"], 3: ["triolets de noires", "triolets"], 4: ["croches", "doubles croches"] };

export default function FingeringScreen() {
  const insets = useSafeAreaInsets();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)

  const [rootPc, setRootPc] = usePref<number>(SHARED, "key", 0, okPc);
  const [scaleId, setScaleId] = usePref("practice", "scale", "major", (id) => SCALES.some((s) => s.id === id));
  const [position, setPosition] = useState(0);
  const [variants, setVariants] = useState<number[]>([]);
  const [exerciseId, setExerciseId] = useState<ExerciseId>("scale");
  const [startOnRoot, setStartOnRoot] = useState(false);
  // Gammes brisées: two cards (motifs of 3 and of 4 notes); the motif is one of BROKEN_PATTERNS of that size, or
  // « custom », built in the exercise sheet (as many notes as the card's size).
  const [brokenId, setBrokenId] = useState("p3");
  const [brokenSize, setBrokenSize] = useState<3 | 4>(3);
  const [customs, setCustoms] = useState<Record<3 | 4, number[]>>({ 3: [], 4: [] }); // empty until the player types one
  const [draft, setDraft] = useState<number[] | null>(null); // a custom motif being typed (not full yet)
  const custom = customs[brokenSize];
  const [bpm, setBpm] = usePref("practice", "tempo", settings.startTempo, okTempo);
  const [bpmText, setBpmText] = useState(String(bpm));
  const [metronome, setMetronome] = usePref("practice", "metronome", settings.startMetronome);
  const [loop, setLoop] = usePref("practice", "loop", false);
  // Speed trainer (M5 / FS-72): after each pass played through, the tempo goes up by `speedStep` (no count-in between).
  const [speedOn, setSpeedOn] = usePref("practice", "speed", false);
  const [pickMode, setPickMode] = usePref<PickMode>("practice", "pickMode", "alternate", (m) => ["alternate", "sweep", "economy"].includes(m));
  const [speedStep, setSpeedStep] = usePref<number>("practice", "speedStep", 4, (n) => [2, 4, 8].includes(n));
  const [records, setRecords] = usePref<Record<string, number>>(SHARED, "records", {}, (r) => typeof r === "object" && !Array.isArray(r));
  const noCount = useRef(false); // the next start goes on without a count-in (speed trainer)
  const autoStart = useRef(false); // start again once the new tempo is set
  // Slow pace (default): a group of notes lasts 2 beats instead of 1, the BPM keeps a usual value.
  const [slow, setSlow] = useState(true);
  const [beat, setBeat] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  useKeepAwakeWhile(playing); // FS-52: the screen stays on while it plays
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  // Pause: the note (group start) where the exercise stopped — Play goes on from there; Stop, a change or leaving
  // the exercise go back to the start.
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const fromPause = useRef(false); // the place comes from Pause (not a tapped note): it goes on at once, no count-in
  const [active, setActive] = useState<{ midi: number; string: number; fret: number } | null>(null);
  // One focused sheet per pill ("exercise" = the title), and the key wheel.
  const [sheet, setSheet] = useState<null | "exercise" | "scale" | "arpType" | "where" | "variant" | "display">(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const closeSheet = () => setSheet(null);
  const [horizontal, setHorizontal] = useState(false);
  const [setIdx, setSetIdx] = useState(0);
  // Horizontal: number of strings a group is spread over (null = one note per string).
  const [stringCount, setStringCount] = useState<number | null>(null);
  const [extent, setExtent] = useState<Extent>("octave");
  // Subject of the exercises: scales (with the exercises above) or the 4-note arpeggio shapes.
  const [subject, setSubject] = useState<"scale" | "arp" | "pairs">("scale");
  const brokenOffsets = useMemo(() => {
    // Only for a scale exercise: the arpeggios and the triad pairs keep exerciseId from the last scale card opened.
    if (subject !== "scale" || exerciseId !== "broken") return undefined;
    // A custom motif not typed yet: the first motif of that size plays meanwhile.
    if (brokenId === "custom" && custom.length) return custom;
    return (BROKEN_PATTERNS.find((b) => b.id === brokenId && brokenId !== "custom") ?? BROKEN_PATTERNS.find((b) => b.offsets.length === brokenSize) ?? BROKEN_PATTERNS[0]).offsets;
  }, [subject, exerciseId, brokenId, custom]);
  // The tab opens on the exercise library; a card opens the exercise screen, set for that exercise.
  // S’exercer: the library or an exercise.
  const [view, setView] = useState<"library" | "exercise" | "modes" | "guides" | "shells" | "impro">("library");
  const [presetId, setPresetId] = useState<string | null>(null);
  const arp = subject === "arp";
  // Triad pairs (IV & V of the key, through a position of the major scale), played in triplets.
  const pairs = subject === "pairs";
  const [pairStyle, setPairStyle] = useState<PairStyle>("up");
  const [arpType, setArpType] = useState<ArpTypeId>("maj7");
  const [arpShape, setArpShape] = useState(0);
  const [arpVariant, setArpVariant] = useState(0);
  const [towardBody, setTowardBody] = useState(true);
  // Horizontal arpeggios: the 5 shapes linked two by two, or the triad on pairs of strings (+ the 7th or not).
  const [arpKind, setArpKind] = useState<"shapes" | "twoStrings">("shapes");
  const [withSeventh, setWithSeventh] = useState(true);
  const cancelRef = useRef<(() => void) | null>(null);

  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  // Phones in portrait: the menu button is a round icon, the play button has no label.
  const usableW = width - insets.left - insets.right - 8;
  const fretScale = isLandscape ? fitScale(usableW, 16) : 1;
  // Landscape: the tab bar sits at the top right, over the header (no bottom bar).
  const tabBarH = usesNativeTabs || width > height ? 0 : 49 + insets.bottom;

  useEffect(() => {
    initAudio();
    preloadClicks();
    return () => cancelRef.current?.();
  }, []);

  const formula = useMemo(() => SCALES.find((s) => s.id === scaleId)!, [scaleId]);
  // What is shown on the neck and written on the score: the scale, or the chord of the arpeggio.
  const shown = useMemo(() => (pairs ? PAIR_FORMULA : arp ? arpFormula(arpType) : formula), [pairs, arp, arpType, formula]);
  const nameOf = useFormulaNames(rootPc, shown); // the notes spelled as in the scale / chord (M1)
  // The score spells the notes from a 7-note scale (key signature): the major scale for the triad pairs.
  const scoreFormula = pairs ? MAJOR : shown;
  // Arpeggios are played 4 notes per beat (like the seventh arpeggios): same pulse, tempo and groups.
  const twoStrings = arp && horizontal && arpKind === "twoStrings";
  // Arpeggios: 4 notes per beat; the triad on 2 strings without its 7th: 3 notes per beat (triplets).
  const rhythmId: ExerciseId = pairs ? "triads" : arp ? (twoStrings && !withSeventh ? "triads" : "sevenths") : exerciseId;
  const degreeMap = useMemo(() => buildDegreeMap(rootPc, shown), [rootPc, shown]);
  const degrees = useMemo(() => formulaDegrees(shown), [shown]);
  const visibleLayers = useMemo(() => new Set(degrees), [degrees]);
  const colored = useMemo(() => new Set<DegreeKey>(["root"]), []);
  const boxes = useMemo(() => scaleBoxes(rootPc, pairs ? MAJOR : formula, true), [rootPc, pairs, formula, settings.fretCount]);
  const pos = Math.min(position, boxes.length - 1);
  // 2/2 (the same position an octave up) only where it fits on the neck and gives something to play.
  const hasSecond = useMemo(
    () =>
      boxes.map((b) => {
        if (!hasFullSecond(b, settings.fretCount)) return false; // every note of the 1/2, an octave up
        const w = boxVariant(b, 1);
        if (arp || horizontal || twoStrings) return true;
        const seq = pairs ? pairSequence(rootPc, w, pairStyle) : buildExercise(positionLadder(rootPc, formula, w), exerciseId, rootPc, startOnRoot, brokenOffsets);
        return seq.length > 0;
      }),
    [boxes, settings.fretCount, arp, horizontal, twoStrings, pairs, rootPc, pairStyle, formula, exerciseId, startOnRoot, brokenOffsets],
  );
  const variant = hasSecond[pos] ? (variants[pos] ?? 0) : 0;
  const positionWindow = useMemo(() => boxVariant(boxes[pos], variant), [boxes, pos, variant]);

  // Exercises that don't fit the scale (triads on a pentatonic, anything but the scale on special scales).
  useEffect(() => {
    if (!exerciseAllowed(exerciseId, formula)) setExerciseId("scale");
  }, [formula, exerciseId]);

  // Horizontal mode: needs groups of 2+ notes (no single-note scale) and a 7-note or pentatonic scale (no special scale).
  const horizontalOk = !pairs && (arp || (!formula.special && exerciseId !== "broken")); // broken scales: in a position only
  useEffect(() => {
    if (horizontal && !horizontalOk) setHorizontal(false);
  }, [horizontal, horizontalOk]);
  useEffect(() => {
    if (!arp && horizontal && exerciseId === "scale") setExerciseId("thirds");
  }, [arp, horizontal, exerciseId]);
  // Lowest strings by default whenever the exercise (so the group size) changes.
  useEffect(() => {
    setSetIdx(0);
  }, [exerciseId]);

  // Horizontal mode: the chord groups stay on a set of adjacent strings and climb the neck.
  const stringCounts = useMemo(() => stringCountsFor(exerciseId), [exerciseId]);
  const nStrings = stringCount !== null && stringCounts.includes(stringCount) ? stringCount : stringCounts[stringCounts.length - 1];
  const stringSets = useMemo(() => stringSetsFor(exerciseId, nStrings), [exerciseId, nStrings]);
  const setI = Math.min(setIdx, stringSets.length - 1);
  const hGroups = useMemo(
    () => (horizontal ? buildHorizontalGroups(rootPc, formula, exerciseId, stringSets[setI], extent === "all" ? -1 : 0, extent) : []),
    [horizontal, rootPc, formula, exerciseId, stringSets, setI, extent, settings.fretCount],
  );
  // Only the notes actually played are lit (no orphan note without its group at the ends of the neck).
  // Arpeggios: the shape in one position, or the route from the shape to its neighbour (horizontal).
  const arpList = useMemo<ArpNote[][]>(
    () => (!arp ? [] : horizontal ? arpRoutes(arpType, arpShape, rootPc, towardBody) : arpShapePlacements(arpType, arpShape, rootPc)),
    [arp, horizontal, arpType, arpShape, rootPc, towardBody, settings.fretCount],
  );
  const arpV = Math.max(0, Math.min(arpVariant, arpList.length - 1));
  const twoStringGroups = useMemo(
    () => (twoStrings ? arpTwoStringGroups(arpType, rootPc, withSeventh) : []),
    [twoStrings, arpType, rootPc, withSeventh, settings.fretCount],
  );
  const arpNotes = useMemo<ArpNote[]>(() => (twoStrings ? twoStringGroups.flat() : arpList[arpV] ?? []), [twoStrings, twoStringGroups, arpList, arpV]);
  useEffect(() => {
    setArpVariant(0);
  }, [arpType, rootPc, horizontal, towardBody]);
  const windowRange = useMemo(
    () => (arp ? arpWindow(arpNotes, horizontal) : horizontal ? routeWindow(hGroups) : positionWindow),
    [arp, arpNotes, horizontal, hGroups, positionWindow],
  );
  const stringSetName = (st: { strings: number[] }) => st.strings.map((s) => nameOf(pcOf(TUNING[s]))).join("·");

  const ladder = useMemo(() => positionLadder(rootPc, formula, positionWindow), [rootPc, formula, positionWindow]);
  const sequence = useMemo(
    () => (pairs ? pairSequence(rootPc, positionWindow, pairStyle) : twoStrings ? arpGroupsUpDown(twoStringGroups) : arp ? arpUpDown(arpNotes, !horizontal && startOnRoot) : horizontal ? hGroups.flat() : buildExercise(ladder, exerciseId, rootPc, startOnRoot, brokenOffsets, loop && !speedOn)),
    [pairs, positionWindow, pairStyle, twoStrings, twoStringGroups, arp, arpNotes, horizontal, hGroups, ladder, exerciseId, rootPc, startOnRoot, brokenOffsets, loop, speedOn],
  );
  const exercise = defOf(rhythmId, brokenOffsets);

  // The group of notes being played (or about to be, during the count-in): ringed on the neck.
  const groupSize = exercise.offsets.length;
  const nextCells = useMemo(() => {
    if (groupSize < 2) return null;
    const cur = stepIdx !== null ? stepIdx : beat !== null ? 0 : null;
    if (cur === null) return null;
    const start = Math.floor(cur / groupSize) * groupSize;
    const cells = new Set<string>();
    sequence.slice(start, start + groupSize).forEach((st) => st.loc && cells.add(cellKey(st.loc.string, st.loc.fret)));
    return cells;
  }, [groupSize, stepIdx, beat, sequence]);

  // Score under the fretboard: portrait always; landscape on request (staff only, to save height).
  const showScore = !isLandscape || settings.showScoreLandscape;
  // Landscape: the tablature is shown only when the screen is tall enough (tablets); phones keep the staff alone.
  const landscapeRoom = height - insets.top - tabBarH - bottomChrome - 52 - 22 - 8 - 6 * LANDSCAPE_ROW_MIN - 6;
  const tabOn = settings.showTab && (!isLandscape || landscapeRoom >= 214);
  // FS-85 — fingers on the neck: every exercise played in ONE position (the scales — up & down, thirds, triads, 7th
  // arpeggios, broken — and the 4-note arpeggios). Not the ones that travel along the neck (horizontal, triads on two
  // strings, triad pairs): no « Doigtés » there.
  const fingerable = !pairs && !twoStrings && !horizontal;
  const showFingers = fingerable && settings.showFingers; // Étiquettes › Doigtés (Réglages, or the display sheet)
  const fingerLabels = useMemo(() => {
    if (!showFingers) return null;
    const out = new Map<string, string>();
    const cells = new Map<string, { midi: number; string: number; fret: number }>();
    placedNotes(sequence).forEach((n) => cells.set(`${n.string}:${n.fret}`, n)); // the notes the exercise plays
    scaleFingering([...cells.values()]).forEach((f, k) => out.set(k, fingerLabel(f)));
    return out;
  }, [showFingers, sequence]);
  // The pick strokes, on every exercise: their own setting, with names, degrees or fingers alike — portrait and
  // landscape (staff only). Strict alternate picking, carried on from one loop to the next; the 4-note arpeggios
  // offer sweep and economy picking too.
  const showPicks = settings.showPicks;
  const picks = useMemo(() => (showPicks ? pickSequence(sequence, arp && !horizontal ? pickMode : "alternate") : null), [showPicks, sequence, arp, horizontal, pickMode]);
  const { layout } = useScore(sequence, pairs ? "triads" : arp ? "path" : exerciseId, exercise.perBeat, rootPc, scoreFormula, tabOn, slow, bpm, pulseOf(rhythmId, slow, brokenOffsets).half, picks);
  const rowH = isLandscape
    ? Math.max(
        showScore ? LANDSCAPE_ROW_MIN : 26,
        Math.min(34, Math.floor((height - insets.top - tabBarH - bottomChrome - 52 - 22 - 8 - (showScore ? layout.height + 6 : 0)) / 6)),
      )
    : 34;

  // Tempo is in beats (quarter notes) per minute; each exercise has its own ceiling (its fastest notes stay playable).
  const maxBpm = maxBpmFor(rhythmId, slow, brokenOffsets);
  const pulse = pulseOf(rhythmId, slow, brokenOffsets);
  // Count-in: one bar, or only its second half when the tempo is slow (under 70), so the wait stays short.
  // Réglages › Exercices (E2): no count-in, 2 bars, or 1 bar (half of it under 70).
  const countBeats = settings.countIn === 0 ? 0 : settings.countIn === 2 ? 2 * pulse.barPulses : bpm < 70 ? pulse.barPulses / 2 : pulse.barPulses;
  const countOffset = countBeats === pulse.barPulses / 2 ? pulse.barPulses / 2 : 0; // half a bar counts "3, 4" (or "2" in 2/2)
  const commitBpm = useCallback(
    (text: string) => {
      const n = parseInt(text, 10);
      const v = Math.max(MIN_BPM, Math.min(maxBpm, Number.isFinite(n) ? n : 80));
      setBpm(v);
      setBpmText(String(v));
    },
    [maxBpm],
  );
  // Each exercise starts at its own comfortable tempo (eighths 80, triplets 60, sixteenths 50) — when it changes, not
  // when the screen opens: the tempo remembered from the last visit stays (E9).
  const tempoMounted = useRef(false);
  useEffect(() => {
    if (!tempoMounted.current) {
      tempoMounted.current = true;
      return;
    }
    commitBpm(String(defaultBpmFor(rhythmId, slow, brokenOffsets)));
  }, [rhythmId, slow, commitBpm, exercise.perBeat]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (bpm > maxBpm) commitBpm(String(maxBpm));
  }, [bpm, maxBpm, commitBpm]);

  // Load the audio players of every note of the exercise ahead of time: no delay when it starts.
  useEffect(() => {
    preloadNotes(sequence.map((st) => st.midi));
  }, [sequence]);

  const stop = useCallback(() => {
    cancelRef.current?.();
    cancelRef.current = null;
    setPlaying(false);
    setActive(null);
    setStepIdx(null);
    setBeat(null);
  }, []);

  // Any change of the exercise stops what is playing (and forgets a pause) — except the speed trainer's own tempo
  // step while its passes go on (chainBpm).
  const chainBpm = useRef<number | null>(null);
  const passBpm = useRef(bpm); // the tempo of the pass playing
  useEffect(() => {
    if (chainBpm.current !== null && chainBpm.current === bpm) {
      chainBpm.current = null;
      return;
    }
    stop();
    setPausedAt(null);
  }, [sequence, bpm, slow, loop, metronome, stop]);
  // Stop: back to the start.
  const stopAll = () => {
    stop();
    setPausedAt(null);
  };
  // Speed trainer: the tempo went up at the end of a pass — the next pass starts at once (after the stop above).
  useEffect(() => {
    if (!autoStart.current) return;
    autoStart.current = false;
    togglePlayRef.current();
  }, [bpm]);

  const selectPosition = useCallback(
    (i: number | null) => {
      if (i === null) return;
      if (i === pos) {
        if (!hasSecond[i]) return; // no 2/2 here
        setVariants((prev) => {
          const next = Array.from({ length: boxes.length }, (_, k) => prev[k] ?? 0);
          next[i] = next[i] === 1 ? 0 : 1;
          return next;
        });
      } else {
        setVariants([]);
        setPosition(i);
      }
    },
    [pos, boxes.length, hasSecond],
  );

  const showStep = useCallback(
    (i: number, silent = false) => {
      const step = sequence[i];
      if (!step) return;
      if (!silent) playNote(step.midi, settings.volume);
      setStepIdx(i);
      setActive(step.loc ? { midi: step.midi, string: step.loc.string, fret: step.loc.fret } : null);
    },
    [sequence, settings.volume],
  );

  const pickPreset = (p: ExercisePreset) => {
    stop();
    noteOpened({ tab: "doigte", id: p.id, name: p.name }); // the Accueil's « Reprendre » (E10)
    if (p.subject === "modes" || p.subject === "guides" || p.subject === "shells" || p.subject === "impro") {
      setPresetId(p.id);
      setView(p.subject);
      return;
    }
    setSubject(p.subject);
    if (p.exerciseId) setExerciseId(p.exerciseId);
    if (p.pattern) {
      setBrokenId(p.pattern);
      setBrokenSize((BROKEN_PATTERNS.find((b) => b.id === p.pattern)?.offsets.length ?? 3) === 4 ? 4 : 3);
      setDraft(null);
    }
    setHorizontal(p.horizontal);
    if (p.arpKind) setArpKind(p.arpKind);
    setPresetId(p.id);
    setView("exercise");
  };
  const backToLibrary = () => {
    stop();
    setPausedAt(null); // leaving the exercise resets it
    setSheet(null);
    setView("library");
  };
  useTabReset("doigte", backToLibrary); // the S’exercer tab always opens on the library (FS-36)
  // The Accueil's « Reprendre » (E10): opens the exercise it names.
  useOpenRequest("doigte", (id) => {
    const p = PRESETS.find((x) => x.id === id);
    if (p) pickPreset(p);
  });


  // iPhone / Android: the whole sequence is mixed ahead into one sound file (render.ts) — the rhythm no longer depends on
  // the JavaScript thread. It is mixed while nothing plays, a moment after each change, so Play starts at once.
  const renderSpec = (skipCount = false, atBpm = bpm): RenderSpec => ({
    midis: sequence.map((st) => st.midi),
    noteMs: 60000 / atBpm / pulse.notesPerPulse,
    beatMs: 60000 / atBpm,
    beats: skipCount ? 0 : countBeats,
    firstBeat: countOffset,
    loop: loop && !speedOn,
    volume: settings.volume,
    metronome: metronome ? { barPulses: pulse.barPulses, volume: settings.volume } : null,
  });
  useEffect(() => {
    if (!renderedPlayback || playing || !sequence.length) return;
    const id = setTimeout(() => prerender(renderSpec()), 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequence, bpm, loop, metronome, settings.volume, countBeats, playing]);

  // The best tempo held, per exercise, key and pace (M5): Accueil and the tempo sheet show it.
  const recordKey = presetId ? `${presetId}|${rootPc}|${slow ? "s" : "n"}` : null;
  const togglePlayRef = useRef<() => void>(() => undefined);
  const togglePlay = () => {
    if (playing) {
      // Pause: stop the sound, keep the place (the start of the beat being played), shown on the neck and the score.
      const per = Math.max(1, Math.round(pulse.notesPerPulse));
      const at = Math.min(sequence.length - 1, Math.floor((stepIdx ?? 0) / per) * per);
      stop();
      setPausedAt(at);
      fromPause.current = true;
      showStep(at, true);
      return;
    }
    if (!sequence.length) return;
    const from = pausedAt ?? 0; // after a pause: from where it stopped
    setPausedAt(null);
    // Speed trainer (the next pass) or after a pause: on without a count-in.
    const skip = noCount.current || (pausedAt !== null && fromPause.current);
    noCount.current = false;
    fromPause.current = false;
    begin(from, skip);
  };
  togglePlayRef.current = togglePlay;
  const begin = (base: number, skip: boolean) => {
    // The end of a pass played through: the record (M5), then — speed trainer — the next pass, faster.
    passBpm.current = bpm;
    const finishPass = () => {
      cancelRef.current = null;
      setPlaying(false);
      setActive(null);
      setStepIdx(null);
      setBeat(null);
      const b = passBpm.current; // the tempo of the pass that ended (the speed trainer's chain may have raised it)
      if (recordKey) setRecords((r) => (b > (r[recordKey] ?? 0) ? { ...r, [recordKey]: b } : r));
      if (speedOn && b < maxBpm) {
        noCount.current = true;
        autoStart.current = true;
        commitBpm(String(Math.min(maxBpm, b + speedStep)));
      }
    };
    // A resume plays on from `base` in the same run (the loop then plays the whole pass): no gap, no new start.
    const finish = finishPass;
    if (renderedPlayback) {
      let cancelled = false;
      cancelRef.current = () => {
        cancelled = true;
      };
      setPlaying(true);
      // The screen follows the sound itself (its position in the file), not a separate timer.
      // A resume plays the same mixed file (count-in skipped) from the note it resumes on: a seek, nothing to mix.
      const spec = renderSpec(skip);
      playRendered(
        spec,
        {
          onBeat: (bt) => setBeat(((countOffset + bt) % pulse.barPulses) + 1),
          onNote: (n) => {
            setBeat(null);
            showStep(n, true);
          },
          onEnd: finish,
        },
        spec.beats * spec.beatMs + base * spec.noteMs,
        // Speed trainer: each next pass, faster, starts right after the one before (mixed while it plays).
        speedOn
          ? {
              next: (k) => {
                const prev = Math.min(maxBpm, bpm + (k - 1) * speedStep);
                if (prev >= maxBpm) return null;
                return renderSpec(true, Math.min(maxBpm, bpm + k * speedStep));
              },
              onPass: (k) => {
                const held = Math.min(maxBpm, bpm + (k - 1) * speedStep);
                const now = Math.min(maxBpm, bpm + k * speedStep);
                if (recordKey) setRecords((r) => (held > (r[recordKey] ?? 0) ? { ...r, [recordKey]: held } : r));
                chainBpm.current = now;
                passBpm.current = now;
                commitBpm(String(now));
              },
            }
          : undefined,
      ).then((h) => {
        if (cancelled) {
          h?.stop();
          return;
        }
        if (!h) {
          startLive(finish, skip, base); // could not load the mixed file: the live sampler plays it
          return;
        }
        cancelRef.current = h.stop;
      });
      return;
    }
    startLive(finish, skip, base);
  };

  const startLive = (finish: () => void, skipCount = false, base = 0) => {
    resumeWebAudio();
    cancelRef.current = runSequence({
      length: sequence.length,
      from: base,
      noteMs: 60000 / bpm / pulse.notesPerPulse,
      beatMs: 60000 / bpm, // a beat = the pulse (quarter note, or half note for the slow triplets)
      beats: skipCount ? 0 : countBeats,
      loop: loop && !speedOn,
      onBeat: (b) => {
        if (!webAudioScheduling) playClick((countOffset + b) % pulse.barPulses, settings.volume);
        setBeat(((countOffset + b) % pulse.barPulses) + 1);
      },
      onNote: (n) => {
        setBeat(null);
        showStep(n, webAudioScheduling);
      },
      onClick: metronome ? (k) => playClick(k % pulse.barPulses, settings.volume) : undefined,
      // Web: sounds scheduled ahead on the audio clock (notes, count-in and metronome stay exactly together).
      audio: webAudioScheduling
        ? {
            beat: (b, at) => playClick((countOffset + b) % pulse.barPulses, settings.volume, at),
            note: (n, at) => playNote(sequence[n].midi, settings.volume, at),
            click: metronome ? (k, at) => playClick(k % pulse.barPulses, settings.volume, at) : undefined,
            cancel: stopWebNotes,
          }
        : undefined,
      onEnd: finish,
    });
    setPlaying(true);
  };


  // A note tapped on the score (stopped or paused): it stays lit (and is heard), and Play goes on from it exactly as
  // after a pause — from the start of its beat, at once, no count-in. Stop goes back to the start of the exercise.
  const tapNote = useCallback(
    (i: number) => {
      if (playing) return;
      const per = Math.max(1, Math.round(pulse.notesPerPulse));
      setPausedAt(Math.min(sequence.length - 1, Math.floor(i / per) * per));
      fromPause.current = true;
      showStep(i);
    },
    [playing, showStep, pulse.notesPerPulse, sequence.length],
  );

  // A note tapped on the neck: heard; when it belongs to the exercise (stopped or paused), it is also the place
  // Play goes on from — like a note tapped on the score (its next occurrence after the current place, else the first).
  const onNotePress = useCallback(
    (midi: number, s: number, f: number) => {
      Haptics.selectionAsync().catch(() => {});
      const at = (k: number) => sequence[k]?.loc?.string === s && sequence[k]?.loc?.fret === f;
      const idx = playing ? -1 : (() => {
        for (let k = (stepIdx ?? -1) + 1; k < sequence.length; k++) if (at(k)) return k;
        return sequence.findIndex((_, k) => at(k));
      })();
      if (idx >= 0) {
        tapNote(idx);
        return;
      }
      setActive({ midi, string: s, fret: f });
      if (settings.soundOnTap) playNote(midi, settings.volume);
    },
    [settings.soundOnTap, settings.volume, sequence, playing, stepIdx, tapNote],
  );

  const selectArpShape = (i: number) => {
    if (i === arpShape) setArpVariant(arpList.length > 1 ? (arpV + 1) % arpList.length : 0);
    else {
      setArpShape(i);
      setArpVariant(0);
    }
  };
  const arpSymbol = sym(ARP_TYPES.find((t) => t.id === arpType)!.symbol);
  const empty = sequence.length === 0;

  const modeChips = (
    <>
      <Chip testID="mode-position" label={tr("Sur une position")} selected={!horizontal} onPress={() => setHorizontal(false)} />
      <Chip testID="mode-horizontal" label={tr("Horizontal")} selected={horizontal} dim={!horizontalOk} onPress={() => horizontalOk && setHorizontal(true)} />
    </>
  );
  const stringChips = stringSets.map((st, i) => (
    <Chip key={i} testID={`hz-strings-${i}`} label={stringSetName(st)} selected={setI === i} onPress={() => setSetIdx(i)} />
  ));

  const arpTypeChips = ARP_TYPES.map((t) => (
    <Chip key={t.id} testID={`arp-type-${t.id}`} label={`${nameOf(rootPc)}${sym(t.symbol)}`} selected={arpType === t.id} onPress={() => setArpType(t.id)} />
  ));
  const arpShapeChips = ARP_SHAPES.map((name, i) => (
    <Chip
      key={name}
      testID={`arp-shape-${i}`}
      label={tr(name)}
      badge={arpShape === i && arpList.length > 1 ? `${arpV + 1}/${arpList.length}` : undefined}
      badgeTone={arpV === 1 ? "accent" : "primary"}
      selected={arpShape === i}
      onPress={() => selectArpShape(i)}
    />
  ));

  const [pairA, pairB] = pairRoots(rootPc);
  const pairStyleChips = PAIR_STYLES.map((st) => (
    <Chip key={st.id} testID={`pair-style-${st.id}`} label={tr(st.name)} selected={pairStyle === st.id} onPress={() => setPairStyle(st.id)} />
  ));

  // The played / touched note isn't written out (it goes too fast during the sequence): only a route problem is.
  const infoContent = empty ? (
    <Text style={styles.infoMeta} numberOfLines={1}>
      {horizontal ? tr("Parcours impossible sur ces cordes.") : tr("Position trop courte : essayez 1/2.")}
    </Text>
  ) : null;

  // ---- What each pill says: the screen shows everything that is set ----
  const arpOther = ARP_SHAPES[(arpShape + (towardBody ? 1 : ARP_SHAPES.length - 1)) % ARP_SHAPES.length];
  const arpBadge = (horizontal ? `${tr(ARP_SHAPES[arpShape])} → ${tr(arpOther)}` : tr("Schéma {name}", { name: tr(ARP_SHAPES[arpShape]) })) + (arpList.length > 1 ? ` · ${arpV + 1}/${arpList.length}` : "");
  const twoBadge = withSeventh ? tr("2 cordes · avec 7e") : tr("2 cordes · triade");
  const positionBadge = twoStrings ? twoBadge : arp ? arpBadge : horizontal ? tr("Horizontal · {strings}", { strings: stringSetName(stringSets[setI]) }) : (hasSecond[pos] ? `Pos. ${pos + 1} · ${variant + 1}/2` : `Pos. ${pos + 1}`);
  const scaleExercise = defOf(exerciseId, brokenOffsets);
  const preset = PRESETS.find((p) => p.id === presetId);
  const brokenLabel = brokenOffsets ? `${tr("Gamme brisée")} ${brokenOffsets.map((o) => o + 1).join("")}` : null;
  const exerciseTitle = brokenLabel ?? (preset ? tr(preset.name) : pairs
    ? tr("Paires de triades")
    : arp
      ? twoStrings
        ? tr("3 sons sur 2 cordes")
        : tr("Arpèges 4 sons")
      : tr(scaleExercise.name));
  // Landscape: short labels, so that the whole header fits on one row next to the tab bar.
  const exerciseShort = brokenLabel ?? (pairs ? tr("Paires") : arp ? (twoStrings ? tr("Triades 2 cordes") : tr("Arpèges")) : tr(scaleExercise.name));
  const whereShort = twoStrings
    ? withSeventh
      ? tr("2 cordes · 7e")
      : tr("2 cordes")
    : arp
      ? horizontal
        ? `${tr(ARP_SHAPES[arpShape])} → ${tr(arpOther)}`
        : tr("Schéma {name}", { name: tr(ARP_SHAPES[arpShape]) })
      : horizontal
        ? stringSetName(stringSets[setI])
        : (hasSecond[pos] ? `Pos. ${pos + 1} · ${variant + 1}/2` : `Pos. ${pos + 1}`);
  const modeLabel = !pairs ? (horizontal ? tr("Horizontal") : tr("Sur une position")) : null;
  const keyLabel = `${nameOf(rootPc)}${arp ? arpSymbol : ""}`;
  // FS-42: one button for the key and the colour (scale or arpeggio type); the pairs exercises only have a key.
  // Arpeggios: the chord symbol says it all (G∆7, not « G∆7 · Majeur 7 »).
  const keyModeLabel = (short: boolean) => (arp ? keyLabel : `${nameOf(rootPc)} · ${short ? shortName(formula) : tr(formula.name)}`);
  const wheelSize = useSheetWheelSize();
  const wheelBlock = <KeyWheelView size={wheelSize} rootPc={rootPc} nameOf={nameOf} onChange={setRootPc} />;
  const paceNotes = PACE_NOTES[exercise.perBeat] ?? ["noires", "croches"];

  // ---- Gammes brisées: the motif of the card's size, chosen or built (tap the degrees) ----
  const typed = draft ?? custom;
  const tapDegree = (d: number) => {
    const next = [...(draft ?? []), d - 1];
    if (next.length < brokenSize) return setDraft(next);
    setCustoms({ ...customs, [brokenSize]: next });
    setDraft(null);
  };
  const brokenSheet = (
    <>
      <SectionLabel>{tr("Forme")}</SectionLabel>
      <ChipRow testID="broken-patterns">
        {BROKEN_PATTERNS.filter((b) => b.offsets.length === brokenSize).map((b) => (
          <Chip key={b.id} testID={`broken-${b.id}`} label={b.name} selected={brokenId === b.id} onPress={() => setBrokenId(b.id)} />
        ))}
        <Chip
          testID="broken-custom"
          label={custom.length ? tr("Perso · {m}", { m: custom.map((o) => o + 1).join("") }) : tr("Perso")}
          selected={brokenId === "custom"}
          onPress={() => {
            setBrokenId("custom");
            if (!custom.length) setDraft([]); // empty boxes, waiting for the degrees
          }}
        />
      </ChipRow>
      {brokenId === "custom" ? (
        <>
          <Text style={styles.hint}>{tr("Touche {n} degrés dans l’ordre : le motif avance ensuite d’une note à chaque groupe.", { n: brokenSize })}</Text>
          <View style={styles.motifRow} testID="broken-custom-motif">
            {Array.from({ length: brokenSize }, (_, i) => (
              <View key={i} style={[styles.motifSlot, i < typed.length && styles.motifSlotOn, draft !== null && i === draft.length && styles.motifSlotNext]}>
                <Text style={styles.motifSlotText}>{i < typed.length ? typed[i] + 1 : ""}</Text>
              </View>
            ))}
            <Text style={styles.motifPreview} numberOfLines={1}>
              {draft !== null ? tr("Encore {n}…", { n: brokenSize - draft.length }) : custom.length ? patternName(custom) : ""}
            </Text>
          </View>
          <ChipRow testID="broken-custom-keys">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((d) => (
              <Chip key={d} testID={`broken-key-${d}`} label={String(d)} onPress={() => tapDegree(d)} />
            ))}
            {draft !== null ? <Chip testID="broken-key-cancel" label={tr("Annuler")} onPress={() => setDraft(null)} /> : null}
          </ChipRow>
        </>
      ) : null}
    </>
  );

  // ---- Sheet contents ----
  // Title sheet: what the exercise is (and, in landscape, the display settings).
  const infoShown = useInfoShown();
  // The « Théorie » page (aide): the title opens it (the broken scales' title chooses the motif: their i opens it).
  const [theoryOpen, setTheoryOpen] = useState(false);
  const theoryOk = hasTheory(presetId);
  const onTitle = () => (theoryOk && !brokenOffsets ? setTheoryOpen(true) : setSheet("exercise"));
  const theoryI = theoryOk ? (
    <Pressable ref={tourRef("theory-i")} testID="open-theory" onPress={() => setTheoryOpen(true)} hitSlop={8} accessibilityLabel={tr("Théorie")} style={styles.theoryI}>
      <Text style={styles.theoryIText}>i</Text>
    </Pressable>
  ) : null;
  // What the exercise is: in its sheet, and on the screen behind the « i » of the header.
  const exerciseHint = (
    <>
        {pairs
          ? tr("Les triades majeures des degrés IV et V de la tonalité ({a} et {b}), à travers les renversements, dans une position de la gamme majeure. Aussi valable en mineur mélodique.", { a: nameOf(pairA), b: nameOf(pairB) })
          : twoStrings
            ? tr("La triade sur Mi-La, Ré-Sol puis Si-Mi : fondamentale sur la corde grave, tierce et quinte sur la suivante.")
            : arp
              ? horizontal
                ? tr("L’arpège passe du schéma choisi au schéma voisin en se déplaçant sur le manche.")
                : tr("5 schémas · ∆7, 7, m7, Ø")
              : horizontal
                ? `${tr(scaleExercise.description)} ${tr("Les groupes restent sur les mêmes cordes et montent le long du manche.")}`
                : tr(scaleExercise.description)}
    </>
  );
  const exerciseSheet = (
    <>
      <Text style={styles.hint}>{exerciseHint}</Text>
      {isLandscape && (showFingers || showPicks) ? (
        <Text style={styles.hint}>{[showFingers ? tr(FINGER_LEGEND) : null, showPicks && showScore ? tr("médiator : ⊓ aller · V retour") : null].filter(Boolean).join("  —  ")}</Text>
      ) : null}
      {brokenOffsets ? brokenSheet : null}
    </>
  );

  const whereSheet = twoStrings ? (
    <>
      <Text style={styles.hint}>{tr("La triade sur Mi-La, Ré-Sol puis Si-Mi : fondamentale sur la corde grave, tierce et quinte sur la suivante.")}</Text>
      <SectionLabel>{tr("7e")}</SectionLabel>
      <ChipRow testID="arp-seventh-selector">
        <Chip testID="arp-seventh-on" label={tr("Avec la 7e (elle commence)")} selected={withSeventh} onPress={() => setWithSeventh(true)} />
        <Chip testID="arp-seventh-off" label={tr("Sans la 7e")} selected={!withSeventh} onPress={() => setWithSeventh(false)} />
      </ChipRow>
    </>
  ) : arp ? (
    // FS-50: the shape is changed with the arrows on the neck; only the direction stays here (horizontal).
    horizontal ? (
    <>
      <SectionLabel>{tr("Déplacement")}</SectionLabel>
      <ChipRow testID="arp-direction">
        <Chip testID="arp-toward-body" label={tr("Vers la caisse")} selected={towardBody} onPress={() => setTowardBody(true)} />
        <Chip testID="arp-toward-nut" label={tr("Vers le sillet")} selected={!towardBody} onPress={() => setTowardBody(false)} />
      </ChipRow>
    </>
    ) : null
  ) : horizontal ? (
    <>
      <SectionLabel>{tr("Cordes")}</SectionLabel>
      {stringCounts.length > 1 ? (
        <ChipRow testID="hz-string-count">
          {stringCounts.map((n) => (
            <Chip
              key={n}
              testID={`hz-string-count-${n}`}
              label={tr("Sur {n} cordes", { n })}
              selected={nStrings === n}
              onPress={() => {
                setStringCount(n);
                setSetIdx(0);
              }}
            />
          ))}
        </ChipRow>
      ) : null}
      <ChipRow testID="hz-strings">{stringChips}</ChipRow>
      <SectionLabel>{tr("Étendue")}</SectionLabel>
      <ChipRow testID="hz-extent">
        {EXTENTS.map((e) => (
          <Chip key={e.id} testID={`hz-extent-${e.id}`} label={tr(e.name)} selected={extent === e.id} onPress={() => setExtent(e.id)} />
        ))}
      </ChipRow>
    </>
  ) : null;
  // FS-50: positions and arpeggio shapes change with the arrows on the neck; « Départ » is in the display sheet.
  const startBlock =
    !pairs && !twoStrings && !horizontal ? (
      <>
        <SectionLabel>{tr("Départ")}</SectionLabel>
        <ChipRow testID={arp ? "arp-start-selector" : "start-selector"}>
          <Chip testID={arp ? "arp-start-lowest" : "start-lowest"} label={tr("Note la plus grave")} selected={!startOnRoot} onPress={() => setStartOnRoot(false)} />
          <Chip testID={arp ? "arp-start-root" : "start-root"} label={tr("Tonique")} selected={startOnRoot} onPress={() => setStartOnRoot(true)} />
        </ChipRow>
      </>
    ) : null;
  const hasWhere = !!whereSheet; // 2 cordes (7e), horizontal (cordes, déplacement)
  // The arrows follow the neck, from the nut to the body (the 2/2, an octave up, come after Pos. 5).
  const posSteps = useMemo(() => {
    const out: { p: number; v: number; at: number }[] = [];
    boxes.forEach((b, i) => {
      out.push({ p: i, v: 0, at: boxVariant(b, 0).min });
      if (hasSecond[i]) out.push({ p: i, v: 1, at: boxVariant(b, 1).min });
    });
    return out.sort((a, b) => a.at - b.at || a.p - b.p);
  }, [boxes, hasSecond]);
  const arrows = twoStrings ? null : arp ? "shape" : !horizontal && posSteps.length > 0 ? "position" : null;
  // Arpeggio shapes and their placements (1/2, 2/2), in the order of the neck too: the lowest fret first.
  const shapeSteps = useMemo(() => {
    if (!arp || twoStrings) return [];
    const out: { s: number; v: number; at: number }[] = [];
    ARP_SHAPES.forEach((_, s) => {
      const list = horizontal ? arpRoutes(arpType, s, rootPc, towardBody) : arpShapePlacements(arpType, s, rootPc);
      list.forEach((notes, v) => out.push({ s, v, at: Math.min(...notes.map((n) => n.loc.fret)) }));
    });
    return out.sort((a, b) => a.at - b.at || a.s - b.s);
  }, [arp, twoStrings, horizontal, arpType, rootPc, towardBody, settings.fretCount]);
  // No wrap: at an end there is no arrow (FS-50).
  const posAt = Math.max(0, posSteps.findIndex((st) => st.p === pos && st.v === variant));
  const shapeAt = Math.max(0, shapeSteps.findIndex((st) => st.s === arpShape && st.v === arpV));
  const hasPrev = arrows === "shape" ? shapeAt > 0 : posAt > 0;
  const hasNext = arrows === "shape" ? shapeAt < shapeSteps.length - 1 : posAt < posSteps.length - 1;
  const stepBy = (d: number) => {
    if (arrows === "shape") {
      const st = shapeSteps[shapeAt + d];
      if (!st) return;
      setArpShape(st.s);
      setArpVariant(st.v);
      return;
    }
    const st = posSteps[posAt + d];
    if (!st) return;
    setPosition(st.p);
    setVariants(Array.from({ length: boxes.length }, (_, k) => (k === st.p ? st.v : 0)));
  };

  const displaySheet = (
    <>
      {startBlock}
      <SectionLabel>{tr("Partition")}</SectionLabel>
      <ChipRow testID="tab-selector">
        <Chip testID="tab-on" label={tr("Notes + tablature")} selected={settings.showTab} onPress={() => update({ showTab: true })} />
        <Chip testID="tab-off" label={tr("Notes seules")} selected={!settings.showTab} onPress={() => update({ showTab: false })} />
      </ChipRow>
      <SectionLabel>{tr("Partition en paysage")}</SectionLabel>
      <ChipRow testID="score-landscape-selector">
        <Chip testID="score-landscape-on" label={tr("Affichée")} selected={settings.showScoreLandscape} onPress={() => update({ showScoreLandscape: true })} />
        <Chip testID="score-landscape-off" label={tr("Masquée")} selected={!settings.showScoreLandscape} onPress={() => update({ showScoreLandscape: false })} />
      </ChipRow>
      <SectionLabel>{tr("Étiquettes")}</SectionLabel>
      <ChipRow testID="label-selector">
        <Chip testID="label-note" label={tr("Noms des notes")} selected={!showFingers && settings.labelMode === "note"} onPress={() => update({ labelMode: "note", showFingers: false })} />
        <Chip testID="label-degree" label={tr("Degrés")} selected={!showFingers && settings.labelMode === "degree"} onPress={() => update({ labelMode: "degree", showFingers: false })} />
        {fingerable ? <Chip testID="label-fingers" label={tr("Doigtés")} selected={settings.showFingers} onPress={() => update({ showFingers: true })} /> : null}
      </ChipRow>
      <SectionLabel>{tr("Sens du médiator")}</SectionLabel>
      <ChipRow testID="picks-selector">
        <Chip testID="picks-on" label={tr("Affiché")} selected={settings.showPicks} onPress={() => update({ showPicks: true })} />
        <Chip testID="picks-off" label={tr("Masqué")} selected={!settings.showPicks} onPress={() => update({ showPicks: false })} />
      </ChipRow>
      {arp && !horizontal && settings.showPicks ? (
        <>
          <SectionLabel>{tr("Jeu de médiator")}</SectionLabel>
          <ChipRow testID="pick-mode-selector">
            <Chip testID="pick-mode-alternate" label={tr("Aller-retour strict")} selected={pickMode === "alternate"} onPress={() => setPickMode("alternate")} />
            <Chip testID="pick-mode-sweep" label={tr("Sweep")} selected={pickMode === "sweep"} onPress={() => setPickMode("sweep")} />
            <Chip testID="pick-mode-economy" label={tr("Économie")} selected={pickMode === "economy"} onPress={() => setPickMode("economy")} />
          </ChipRow>
          <Text style={styles.hint}>
            {pickMode === "sweep"
              ? tr("Le médiator suit la ligne : aller en montant, retour en descendant, d’une corde à l’autre d’un seul geste.")
              : pickMode === "economy"
                ? tr("Aller-retour sur une même corde ; au changement de corde, le médiator continue vers la nouvelle corde.")
                : tr("Aller, retour, aller… note après note, sans exception.")}
          </Text>
        </>
      ) : null}
    </>
  );

  // ---- The pills: one per setting, each opens only that setting ----
  const pills = (
    <>
      {pairs ? (
        <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />
      ) : (
        <Pill testID={arp ? "pill-arp-type" : "pill-scale"} label={keyModeLabel(false)} accent onPress={() => setSheet(arp ? "arpType" : "scale")} />
      )}
      {hasWhere ? <Pill testID="pill-where" label={positionBadge} onPress={() => setSheet("where")} /> : null}
      {pairs ? <Pill testID="pill-variant" label={tr(PAIR_STYLES.find((p) => p.id === pairStyle)!.name)} onPress={() => setSheet("variant")} /> : null}
      <Pill testID="pill-display" label={tr("Affichage")} icon="sliders" onPress={() => setSheet("display")} />
    </>
  );

  // Stop (while playing or paused): back to the start of the exercise.
  const stopButton = (small: boolean) =>
    playing || pausedAt !== null ? (
      <Pressable testID="fingering-stop" onPress={stopAll} hitSlop={6} style={({ pressed }) => [small ? styles.stopSmall : styles.stopBig, pressed && styles.pressed]} accessibilityLabel={tr("Stop")}>
        <Stop size={small ? 16 : 18} color={colors.onSurface} weight="fill" />
      </Pressable>
    ) : null;

  // ---- The playback bar: loop, metronome, tempo (+ count-in), play ----
  const playbackBar = (
    <View ref={tourRef("playbar")} collapsable={false} style={[styles.playbar, isLandscape && styles.playbarLandscape]} testID="playback-bar">
      <Pressable ref={tourRef("loop")} testID="loop-toggle" onPress={() => setLoop(!loop)} style={({ pressed }) => [styles.barToggle, loop && styles.barToggleOn, pressed && styles.pressed]} accessibilityLabel={tr("Boucle")} accessibilityState={{ selected: loop }}>
        <Repeat size={20} color={loop ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <Pressable testID="metronome-toggle" onPress={() => setMetronome(!metronome)} style={({ pressed }) => [styles.barToggle, metronome && styles.barToggleOn, pressed && styles.pressed]} accessibilityLabel={tr("Métronome")} accessibilityState={{ selected: metronome }}>
        <Metronome size={20} color={metronome ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight="bold" />
      </Pressable>
      <TempoButton
        tour
        variant="bar"
        playbackInSheet={false}
        count={beat}
        bpm={bpm}
        min={MIN_BPM}
        max={maxBpm}
        half={pulse.half}
        subLabel={tr(slow ? paceNotes[0] : paceNotes[1])}
        defaultBpm={defaultBpmFor(rhythmId, slow, brokenOffsets)}
        onBpm={(v) => commitBpm(String(v))}
        pace={{ slow, onChange: setSlow, slowLabel: `${tr("Lent")} · ${tr(paceNotes[0])}`, normalLabel: `${tr("Normal")} · ${tr(paceNotes[1])}` }}
        loop={loop}
        onLoop={setLoop}
        metronome={metronome}
        onMetronome={setMetronome}
        speed={{ on: speedOn, onToggle: setSpeedOn, step: speedStep, onStep: setSpeedStep, record: recordKey ? records[recordKey] ?? null : null }}
      />
      {stopButton(false)}
      <Pressable ref={tourRef("play")} testID="fingering-play" onPress={togglePlay} style={({ pressed }) => [styles.playBig, pressed && styles.pressed, empty && styles.dim]} accessibilityLabel={playing ? tr("Pause") : pausedAt !== null ? tr("Reprendre") : tr("Jouer")}>
        {playing ? <Pause size={22} color={colors.onBrandPrimary} weight="fill" /> : <Play size={22} color={colors.onBrandPrimary} weight="fill" />}
      </Pressable>
    </View>
  );

  if (view === "library") return <ExerciseLibrary currentId={presetId} onPick={pickPreset} />;
  if (view === "modes") return <ModesScreen onBack={backToLibrary} />;
  if (view === "guides") return <GuidesScreen onBack={backToLibrary} />;
  if (view === "shells") return <ShellsScreen onBack={backToLibrary} />;
  if (view === "impro")
    return (
      <>
        <ImproScreen onBack={backToLibrary} />
        <Tour on="impro" />
      </>
    );

  return (
    <InfoScope>
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="fingering-screen">
      <StudioBackground />
      {isLandscape ? (
        // Landscape: one row aligned with the tab bar — exercise, key, scale, position… then tempo + play.
        <View ref={tourRef("header")} collapsable={false} style={[styles.header, styles.headerLandscape, { paddingTop: insets.top + spacing.xs, paddingLeft: Math.max(insets.left, spacing.lg) - insets.left, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
<Pressable testID="back-to-library" onPress={backToLibrary} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("Exercices")} hitSlop={6}>
            <CaretLeft size={20} color={colors.onSurface} weight="bold" />
          </Pressable>
          <Pressable testID="open-exercise" onPress={onTitle} style={({ pressed }) => [styles.titleRow, brokenOffsets && styles.titleButton, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={[styles.title, styles.titleCompact]} testID="fingering-title" numberOfLines={1}>
              {exerciseShort}
            </Text>
            {brokenOffsets ? <CaretDown size={14} color={colors.brandText} weight="bold" /> : null}
          </Pressable>
          {theoryI}
          {pairs ? <KeyButton rootPc={rootPc} nameOf={nameOf} onChange={setRootPc} /> : null}
          <View style={styles.headerPills}>
            <PillRow inset={false}>
              {pairs ? null : (
                <Pill testID={arp ? "pill-arp-type" : "pill-scale"} label={keyModeLabel(true)} accent onPress={() => setSheet(arp ? "arpType" : "scale")} />
              )}
              {hasWhere ? <Pill testID="pill-where" label={whereShort} onPress={() => setSheet("where")} /> : null}
              {pairs ? <Pill testID="pill-variant" label={pairStyle === "alt" ? tr("Alterné") : pairStyle === "up" ? "Up" : "Down"} onPress={() => setSheet("variant")} /> : null}
            </PillRow>
            {infoContent}
          </View>
          {/* Landscape: no room under the score — this button opens the sheet with the description, the legend and the settings. */}
          <SheetButton tour onPress={() => setSheet("exercise")} testID="fingering-info-btn" />
          <View ref={tourRef("playbar")} collapsable={false} style={styles.transportPill} testID="transport-pill">
            {/* FS-65: loop and metronome always in view, as in portrait. */}
            <Pressable testID="loop-toggle" onPress={() => setLoop(!loop)} style={({ pressed }) => [styles.barToggle, styles.barToggleSmall, loop && styles.barToggleOn, pressed && styles.pressed]} accessibilityLabel={tr("Boucle")} accessibilityState={{ selected: loop }}>
              <Repeat size={18} color={loop ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight="bold" />
            </Pressable>
            <Pressable testID="metronome-toggle" onPress={() => setMetronome(!metronome)} style={({ pressed }) => [styles.barToggle, styles.barToggleSmall, metronome && styles.barToggleOn, pressed && styles.pressed]} accessibilityLabel={tr("Métronome")} accessibilityState={{ selected: metronome }}>
              <Metronome size={18} color={metronome ? colors.onBrandTertiary : colors.onSurfaceTertiary} weight="bold" />
            </Pressable>
            <TempoButton
              tour
              playbackInSheet={false}
              count={beat}
              bpm={bpm}
              min={MIN_BPM}
              max={maxBpm}
              half={pulse.half}
              defaultBpm={defaultBpmFor(rhythmId, slow, brokenOffsets)}
              onBpm={(v) => commitBpm(String(v))}
              pace={{ slow, onChange: setSlow, slowLabel: `${tr("Lent")} · ${tr(paceNotes[0])}`, normalLabel: `${tr("Normal")} · ${tr(paceNotes[1])}` }}
              loop={loop}
              onLoop={setLoop}
              metronome={metronome}
              onMetronome={setMetronome}
              speed={{ on: speedOn, onToggle: setSpeedOn, step: speedStep, onStep: setSpeedStep, record: recordKey ? records[recordKey] ?? null : null }}
            />
            {stopButton(true)}
            <Pressable ref={tourRef("play")} testID="fingering-play" onPress={togglePlay} style={({ pressed }) => [styles.playRound, pressed && styles.pressed, empty && styles.dim]} accessibilityLabel={playing ? tr("Pause") : pausedAt !== null ? tr("Reprendre") : tr("Jouer")}>
              {playing ? <Pause size={20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={20} color={colors.onBrandPrimary} weight="fill" />}
            </Pressable>
          </View>
        </View>
      ) : (
        <View ref={tourRef("header")} collapsable={false} style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable testID="back-to-library" onPress={backToLibrary} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("Exercices")} hitSlop={6}>
            <CaretLeft size={20} color={colors.onSurface} weight="bold" />
          </Pressable>
          {/* The title is the exercise: touching it tells what the exercise is. */}
          <Pressable testID="open-exercise" onPress={onTitle} style={({ pressed }) => [styles.headerText, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={styles.kicker}>{modeLabel ? `${tr("S’exercer")} · ${modeLabel}` : tr("S’exercer")}</Text>
            {/* Gammes brisées: the title is a button (the motif is chosen there). */}
            <View ref={tourRef("title")} collapsable={false} style={[styles.titleRow, brokenOffsets && styles.titleButton]}>
              <Text style={[styles.title, { flexShrink: 1 }, brokenOffsets && styles.titleInButton]} testID="fingering-title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {exerciseTitle}
              </Text>
              {brokenOffsets ? <CaretDown size={18} color={colors.brandText} weight="bold" /> : null}
              {theoryI}
            </View>
            {pairs ? <Text style={styles.titleSub}>{tr("Paire {a} & {b}", { a: nameOf(pairA), b: nameOf(pairB) })}</Text> : null}
          </Pressable>
        </View>
      )}

      {!isLandscape ? <PillRow testID="fingering-pills">{pills}</PillRow> : null}

      <View ref={tourRef("neck")} collapsable={false}>
        <Fretboard
          fretScale={fretScale}
          rowH={rowH}
          degreeMap={degreeMap}
          visibleLayers={visibleLayers}
          coloredLayers={colored}
          windowRange={windowRange}
          nextCells={nextCells}
          labelMode={settings.labelMode}
          showNeutral={false}
          nameOf={nameOf}
          activeMidi={active}
          labels={fingerLabels}
          onNotePress={onNotePress}
        />
        {arrows ? <NeckArrows label={positionBadge} onPrev={() => stepBy(-1)} onNext={() => stepBy(1)} hasPrev={hasPrev} hasNext={hasNext} testID="fingering-position-arrows" tour /> : null}
      </View>

      {showScore ? <Score layout={layout} activeIndex={stepIdx} onNotePress={tapNote} testID="fingering-score" /> : null}
      {/* Behind the « i »: what the exercise is, and (FS-85) what the numbers on the neck and the strokes on the score mean. */}
      {/* They give way to the play bar: the zone shrinks and scrolls when the screen is full. */}
      {!isLandscape && infoShown ? (
        <ScrollView style={styles.infoZone} showsVerticalScrollIndicator={false}>
          <InfoNote style={styles.legend} testID="exercise-hint">
            {exerciseHint}
          </InfoNote>
          {showFingers || (showPicks && showScore) ? (
            <InfoNote style={styles.legend} testID="fingers-legend">
              {[showFingers ? tr(FINGER_LEGEND) : null, showPicks && showScore ? tr("médiator : ⊓ aller · V retour") : null].filter(Boolean).join("  —  ")}
            </InfoNote>
          ) : null}
        </ScrollView>
      ) : null}

      {!isLandscape ? (
        <View collapsable={false} style={[styles.bottom, { paddingBottom: bottomChrome + spacing.sm }]}>
          <View style={styles.bottomRow} testID="fingering-info">
            {infoContent}
          </View>
          {playbackBar}
        </View>
      ) : null}

      <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />

      <Sheet visible={sheet === "exercise"} onClose={closeSheet} title={exerciseTitle} testID="exercise-sheet">
        {exerciseSheet}
        {/* Landscape: no "Affichage" pill, its settings are here. */}
        {isLandscape ? displaySheet : null}
      </Sheet>
      <ScalePicker
        visible={sheet === "scale"}
        onClose={closeSheet}
        mode="scale"
        onModeChange={() => {}}
        scalesOnly
        hideAllPosition
        hideLabels
        title={tr("Tonalité et mode")}
        aside={wheelBlock}
        rootPc={rootPc}
        onRootChange={setRootPc}
        selectedId={scaleId}
        onSelect={setScaleId}
        nameOf={nameOf}
        positions={[]}
        selectedPosition={pos}
        positionVariants={variants}
        onPositionChange={selectPosition}
        labelMode={settings.labelMode}
        onLabelModeChange={(m) => update({ labelMode: m })}
      />
      <Sheet visible={sheet === "arpType"} onClose={closeSheet} title={tr("Tonalité et mode")} testID="arp-type-sheet">
        <KeySplit aside={wheelBlock}>
          <ChipRow testID="arp-type-selector">{arpTypeChips}</ChipRow>
        </KeySplit>
      </Sheet>
      <Sheet visible={sheet === "where"} onClose={closeSheet} title={twoStrings ? tr("7e") : arp ? tr("Déplacement") : tr("Cordes")} testID="where-sheet">
        {whereSheet}
      </Sheet>
      <Sheet visible={sheet === "variant"} onClose={closeSheet} title={tr("Variante")} testID="variant-sheet">
        <ChipRow testID="pair-style-selector">{pairStyleChips}</ChipRow>
      </Sheet>
      <Sheet visible={sheet === "display"} onClose={closeSheet} title={tr("Affichage")} testID="display-sheet">
        {displaySheet}
      </Sheet>
      <TheoryScreen id={theoryOpen ? presetId : null} onClose={() => setTheoryOpen(false)} onStart={() => undefined} />
      {view === "exercise" ? <Tour on="scale" /> : null}
    </View>
    </InfoScope>
  );
}

const useStyles = makeStyles((c) => ({
  segment: { flexDirection: "row", marginHorizontal: spacing.lg, marginTop: spacing.sm, padding: 4, borderRadius: radius.pill, backgroundColor: c.surfaceTertiary },
  segBtn: { flex: 1, height: 40, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  segBtnActive: { backgroundColor: c.brandPrimary },
  segText: { fontFamily: fonts.display, fontSize: 14, color: c.onSurfaceTertiary },
  segTextActive: { color: c.onBrandPrimary, fontWeight: "700" },
  screen: { flex: 1, backgroundColor: c.surface },
  headerLandscape: { gap: spacing.sm, paddingBottom: spacing.xs, minHeight: 48 },
  headerPills: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  // Tempo + play grouped in one pill (landscape header).
  // Landscape: metronome + play grouped in one rounded square, same look as the setting pills.
  transportPill: { flexDirection: "row", alignItems: "center", gap: 6, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, flexShrink: 0 },
  playRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  kicker: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  titleButton: { alignSelf: "flex-start", maxWidth: "100%", paddingLeft: spacing.md, paddingRight: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: c.brandPrimary, backgroundColor: c.amberTint, flexShrink: 1 },
  titleInButton: { fontSize: 22, flexShrink: 1 },
  // Playback bar: loop, metronome, tempo, play — the same in portrait (bottom) and landscape (end of the pill row).
  playbar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: 28, borderWidth: 1, borderColor: c.border, backgroundColor: c.panel },
  playbarLandscape: { padding: 4, borderRadius: 26, width: 300, flexShrink: 0 },
  barToggle: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  barToggleOn: { backgroundColor: c.brandTertiary, borderColor: c.brandPrimary },
  barToggleSmall: { width: 40, height: 40, borderRadius: 20 },
  stopBig: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  stopSmall: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surfaceTertiary, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  playBig: { width: 56, height: 56, borderRadius: 28, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  bottom: { marginTop: "auto", paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  landscapeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: 2 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  headerText: { flex: 1, flexShrink: 1, minWidth: 0 },
  // Phones in portrait: 4 round buttons of the same size, closer together, that never shrink or get pushed out.
  headerCompact: { gap: spacing.sm },
  playBtnRound: { width: 44, paddingHorizontal: 0, justifyContent: "center", flexShrink: 0 },
  headerTextCompact: { flexShrink: 0, maxWidth: 260 },
  infoInline: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, minWidth: 0 },
  roundMenuBtn: { flexShrink: 0, width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  pickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceTertiary,
  },
  pickerText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.onSurface },
  brand: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 3, color: c.brandText },
  title: { fontFamily: fonts.display, fontSize: 26, fontWeight: "700", color: c.onSurface },
  titleCompact: { fontSize: 20 },
  titleSub: { fontFamily: fonts.text, fontSize: 15, fontWeight: "400", color: c.onSurfaceTertiary },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: c.brandPrimary,
  },
  playText: { fontFamily: fonts.display, fontSize: 14, fontWeight: "700", color: c.onBrandPrimary },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  dim: { opacity: 0.4 },
  infoBar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, height: 40, paddingHorizontal: spacing.lg },
  infoBottom: { marginTop: "auto", flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 36, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  bottomInfo: { marginTop: "auto", paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: 2, alignItems: "flex-start" },
  bottomBadge: { fontFamily: fonts.text, fontSize: 14, color: c.onSurfaceSecondary },
  bottomRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 26, paddingHorizontal: spacing.sm },
  infoNote: { fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface },
  infoMeta: { flex: 1, fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary },
  bpmRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  stepBtn: { minWidth: 44, height: 40, paddingHorizontal: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  okBtn: { borderColor: c.brandPrimary },
  stepText: { fontFamily: fonts.display, fontSize: 16, fontWeight: "700", color: c.onSurface },
  bpmInput: { width: 72, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surfaceTertiary, textAlign: "center", fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface },
  bpmHint: { flex: 1, fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  divider: { width: 1, height: 24, backgroundColor: c.borderStrong, marginHorizontal: spacing.xs },
  theoryI: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: c.onSurfaceTertiary, alignItems: "center", justifyContent: "center", marginLeft: 6, flexShrink: 0 },
  theoryIText: { fontFamily: fonts.display, fontSize: 12, fontWeight: "700", color: c.onSurfaceTertiary, lineHeight: 14 },
  infoZone: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  legend: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary, textAlign: "center", paddingHorizontal: spacing.lg, marginTop: 2 },
  hint: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, paddingHorizontal: spacing.lg, marginTop: spacing.xs },
  motifRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  motifSlot: { width: 34, height: 38, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  motifSlotOn: { borderColor: c.brandPrimary, backgroundColor: c.amberTint },
  motifSlotNext: { borderColor: c.brandPrimary, borderStyle: "dashed" },
  motifSlotText: { fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface },
  motifPreview: { flex: 1, marginLeft: spacing.sm, fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurfaceSecondary },
}));
