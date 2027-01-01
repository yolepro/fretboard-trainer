import React, { useCallback, useMemo, useState } from "react";
import { busily } from "@/src/busy";
import { GuitarLoader } from "@/src/components/GuitarLoader";
import { clampTempo, useSharedLoop, useSharedMetronome, useSharedTempo } from "@/src/playPrefs";
import { TransportButton } from "@/src/components/TransportButton";
import { LANDSCAPE_NAV_W } from "@/src/components/AppTabBar";
import { MAJOR, PAIR_FORMULA, PAIR_STYLES, pairRoots } from "@/src/music/triadPairs";
import { KeyButton, KeySplit, KeyWheel, KeyWheelView, useSheetWheelSize } from "@/src/components/KeyWheel";
import { RotateHint } from "@/src/components/RotateHint";
import { useStringsLabel } from "@/src/components/useStringsLabel";
import { INTERVALS, intervalTitle } from "@/src/ear/intervals";
import { BERTHA_FORMS, berthaAt, berthaFormula, berthaRoot, berthaSoon, berthaSpelling } from "@/src/music/bertha";
import { enclosureAt, enclosureMoves, enclosureScales, enclosureSpelling, enclosureView } from "@/src/music/enclosures";
import { ZIGZAG_COUNTS, zigzagView } from "@/src/music/zigzag";
import { NECK_ROUTES, lineSlides, passagesUp, sameSlide, squares, type NeckRouteId } from "@/src/music/passages";
import { intervalSpelling, pairAt, type Pair } from "@/src/music/intervals";
import { noteName as spelledName } from "@/src/music/score";
import { NeckArrows } from "@/src/components/NeckArrows";
import { PRESETS } from "@/src/library/exercises";
import { shortName } from "@/src/music/shortNames";
import { Pill, PillRow } from "@/src/components/Pill";
import { Sheet } from "@/src/components/Sheet";
import { ARP_TYPES, TRIAD_TYPES, arpFormula, arpShapePlacements, arpShapesOf, triadFormula } from "@/src/music/arpeggios";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Metronome, Pause, Play, Repeat, Stop } from "phosphor-react-native";

import { Fretboard, fitScale, type ChordMark } from "@/src/components/Fretboard";
import { ScalePicker } from "@/src/components/ScalePicker";
import { Chip, ChipRow, SectionLabel } from "@/src/components/Chip";
import { Score, useScore } from "@/src/components/Score";
import { StudioBackground } from "@/src/components/StudioBackground";
import { SheetButton, InfoNote, InfoScope, useInfoShown } from "@/src/components/ExerciseFrame";
import { TheoryScreen } from "@/src/help/TheoryScreen";
import { Tour } from "@/src/help/Tour";
import { tourRef } from "@/src/help/tourTargets";
import { hasTheory } from "@/src/help/theory";
import {
  BROKEN_PATTERNS,
  EXTENTS,
  INTERVAL_IDS,
  INTERVAL_SCALES,
  MIN_BPM,
  defOf,
  maxBpmFor,
  patternName,
  pulseOf,
  sameNotesAsMajor,
} from "@/src/music/exercises";
import {
  buildDegreeMap,
  cellKey,
  degreeKeyFromNum,
  formulaDegrees,
  pcOf,
  SCALES,
  TUNING,
  type DegreeKey,
} from "@/src/music/theory";
import { usesNativeTabs } from "@/src/navigation";
import { useSettings, useFormulaNames, useChordSym } from "@/src/settings";
import { SHARED, usePref } from "@/src/prefs";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { tr } from "@/src/i18n";
import { countIn, groupCells, positionSteps, practicePlan, chainKey, placeKey, routeKey } from "@/src/music/practicePlan";
import { usePracticePlayback } from "@/src/screens/practice/usePracticePlayback";
import type { PracticeSettings } from "@/src/screens/practice/usePracticeSettings";
import { FINGER_LEGEND, fingerLabel, pickSequence, pickSlides, placedNotes, scaleFingering, type PickMode } from "@/src/music/fingering";

const LANDSCAPE_ROW_MIN = 22;

// Note values per notes-per-beat of the exercise: [slow pace, normal pace].
const PACE_NOTES: Record<number, [string, string]> = { 2: ["noires", "croches"], 3: ["noires (3/4)", "triolets (6/8)"], 4: ["croches", "doubles croches"] };

/**
 * S'exercer › un exercice (gammes, tierces, triades, arpèges, paires, gammes brisées) : manche, partition, lecture.
 * Les réglages viennent de l'onglet (usePracticeSettings), les notes de practicePlan, la lecture de usePracticePlayback.
 */
/** Enchaînement d'arpèges: the start in words, with its degree (♭3, ♭7…): a chord has a « fondamentale », a scale a « tonique ». */
const CHAIN_START: Record<number, string> = {
  1: "Départ fondamentale ({n})",
  3: "Départ tierce ({n})",
  5: "Départ quinte ({n})",
  7: "Départ septième ({n})",
};

export function PracticeScreen({ s, onBack }: { s: PracticeSettings; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const styles = useStyles();
  const { colors } = useTheme();
  const { settings, update } = useSettings();
  const sym = useChordSym(); // ∆7 / ø or maj7 / m7♭5 (M2)

  const {
    rootPc, setRootPc, scaleId, setScaleId, formula,
    position, variants, setPosition, setVariants, exerciseId, gaps, gap, setGap, interval, setInterval, intervalFret: fretWanted, setIntervalFret, passage, setPassage, passageFrom, setPassageFrom, zigzagFrom, setZigzagFrom, zigzagCount, setZigzagCount, berthaForm, setBerthaForm, startOnRoot, setStartOnRoot,
    brokenId, setBrokenId, brokenSize, customs, setCustoms, draft, setDraft, custom, brokenOffsets,
    horizontal, setIdx, setSetIdx, stringCount, setStringCount, extent, setExtent,
    arp, pairs, presetId, pairStyle, setPairStyle,
    arpType, setArpType, arpShape: shapeKept, setArpShape, arpVariant, setArpVariant, chainFrom, setChainFrom, triadFrom, setTriadFrom, arpKind, arpTriad, setArpTriad,
  } = s;

  const [bpmPref, setBpm] = useSharedTempo(); // 1.121: one tempo for the whole app (seen here within the exercise's range)
  const [, setBpmText] = useState(String(bpmPref));
  const [metronome, setMetronome] = useSharedMetronome();
  const [loop, setLoop] = useSharedLoop();
  // Speed trainer (M5 / FS-72): after each pass played through, the tempo goes up by `speedStep` (no count-in between).
  const [speedOn, setSpeedOn] = usePref(SHARED, "speed", false);
  const [pickMode, setPickMode] = usePref<PickMode>("practice", "pickMode", "alternate", (m) => ["alternate", "sweep", "economy"].includes(m));
  const [speedStep, setSpeedStep] = usePref<number>(SHARED, "speedStep", 4, (n) => [2, 4, 8].includes(n));
  const [records, setRecords] = usePref<Record<string, number>>(SHARED, "records", {}, (r) => typeof r === "object" && !Array.isArray(r));
  // Slow pace (default): a group of notes lasts 2 beats instead of 1, the BPM keeps a usual value.
  const [slow, setSlow] = usePref(SHARED, "slow", true); // 1.121: kept, and the same in every exercise
  // One focused sheet per pill ("exercise" = the title), and the key wheel.
  const [sheet, setSheet] = useState<null | "interval" | "gap" | "exercise" | "scale" | "arpType" | "where" | "variant" | "display">(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const closeSheet = () => setSheet(null);

  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  // Phones in portrait: the menu button is a round icon, the play button has no label.
  const usableW = width - insets.left - insets.right - 8;
  // Portrait, Relier les positions: a little tighter, for the position and the note its slide reaches to fit together.
  const fretScale = isLandscape ? fitScale(usableW, 16) : s.subject === "passages" ? Math.min(1, usableW / 460) : s.subject === "zigzag" || s.subject === "enclosures" || s.subject === "bertha" || (arp && horizontal) ? Math.min(1, usableW / 520) : 1;
  // Landscape: the tab bar sits at the top right, over the header (no bottom bar).
  const tabBarH = usesNativeTabs || width > height ? 0 : 49 + insets.bottom;

  // What is shown on the neck and written on the score: the scale, or the chord of the arpeggio.
  const shown = useMemo(() => (pairs ? PAIR_FORMULA : arp && horizontal && arpKind === "twoStrings" ? triadFormula(arpTriad) : arp ? arpFormula(arpType) : formula), [pairs, arp, horizontal, arpKind, arpTriad, arpType, formula]);
  const nameOf = useFormulaNames(rootPc, shown); // the notes spelled as in the scale / chord (M1)
  // The score spells the notes from a 7-note scale (key signature): the major scale for the triad pairs.
  // °7: the score writes its last note as the neck does (A in C°7, not B♭♭).
  const scoreFormula = useMemo(() => (pairs ? MAJOR : arp && shown.id === "dim7" ? { ...shown, intervals: shown.intervals.map((i) => (i.label === "bb7" ? { ...i, num: 6, label: "6" } : i)) } : shown), [pairs, arp, shown]);

  // The exercise: from its settings to the notes played (src/music/practicePlan.ts).
  const repeat = loop && !speedOn;
  const plan = useMemo(
    () =>
      practicePlan({
        rootPc, formula, subject: s.subject, exerciseId, startOnRoot, brokenOffsets, repeat, position, variants, horizontal, setIdx, stringCount, extent,
        pairStyle, arpType, arpShape: shapeKept, arpVariant, chainFrom, triadFrom, arpKind, arpTriad, interval, intervalFret: fretWanted, passage, passageFrom, zigzagFrom, zigzagCount, berthaForm, fretCount: settings.fretCount,
      }),
    [rootPc, formula, s.subject, exerciseId, startOnRoot, brokenOffsets, repeat, position, variants, horizontal, setIdx, stringCount, extent, pairStyle, arpType, shapeKept, arpVariant, chainFrom, triadFrom, arpKind, arpTriad, interval, fretWanted, passage, passageFrom, zigzagFrom, zigzagCount, berthaForm, settings.fretCount],
  );
  const { bertha, arpShape, enclosure, passages, zigzag, starts, startAt, line, routes, routeAt, intervals, intervalPairs, intervalFret, intervalFrets, twoStrings, rhythmId, boxes, pos, hasSecond, variant, stringCounts, nStrings, stringSets, setI, chains, chainI, arpList, arpV } = plan;
  const sequence = plan.sequence;

  const degreeMap = useMemo(() => buildDegreeMap(rootPc, shown), [rootPc, shown]);
  const degrees = useMemo(() => formulaDegrees(shown), [shown]);
  const visibleLayers = useMemo(() => new Set(degrees), [degrees]);
  const colored = useMemo(() => new Set<DegreeKey>(["root"]), []);
  const stringsLabel = useStringsLabel();
  // One string: « Corde de E grave » (two strings are called E); several: « E·A ».
  const stringSetName = (st: { strings: number[] }) => (st.strings.length === 1 ? stringsLabel(st.strings) : st.strings.map((x) => nameOf(pcOf(TUNING[x]))).join("·"));
  const exercise = defOf(rhythmId, brokenOffsets);

  // The group of notes being played (or about to be, during the count-in): ringed on the neck.
  const groupSize = exercise.offsets.length;

  // Score under the fretboard: portrait always; landscape on request (staff only, to save height).
  const showScore = !isLandscape || settings.showScoreLandscape;
  // Landscape: the tablature is shown only when the screen is tall enough (tablets); phones keep the staff alone.
  const landscapeRoom = height - insets.top - tabBarH - bottomChrome - 52 - 22 - 8 - 6 * LANDSCAPE_ROW_MIN - 6;
  const tabOn = settings.showTab && (!isLandscape || landscapeRoom >= 214);
  // FS-85 — fingers on the neck: every exercise played in ONE position (the scales — up & down, thirds, triads, 7th
  // arpeggios, broken — and the 4-note arpeggios). Not the ones that travel along the neck (horizontal, triads on two
  // strings, triad pairs): no « Doigtés » there.
  const fingerable = !line && !enclosure && !bertha && !intervals && !pairs && !twoStrings && !horizontal;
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
  const picks = useMemo(() => (showPicks ? (line ? pickSlides(sequence.length, line.slides) : pickSequence(sequence, arp && !horizontal ? pickMode : "alternate")) : null), [showPicks, line, sequence, arp, horizontal, pickMode]);
  const maxBpm = maxBpmFor(rhythmId, slow, brokenOffsets);
  const bpm = clampTempo(bpmPref, MIN_BPM, maxBpm); // the shared tempo, within this exercise's range
  // Intervalles: no key, each pair is written as its interval reads (F♯–A♯), on the score and on the neck.
  const spelling = useMemo(() => (intervals ? intervalSpelling(intervalPairs, interval, settings.accidental) : enclosure ? enclosureSpelling(enclosure, rootPc, formula, settings.accidental) : bertha ? berthaSpelling(bertha, rootPc, berthaForm, settings.accidental) : null), [bertha, berthaForm, enclosure, rootPc, formula, intervals, intervalPairs, interval, settings.accidental]);
  const { layout } = useScore(sequence, line || intervals || enclosure || bertha ? "path" : pairs ? "triads" : arp ? "path" : exerciseId, exercise.perBeat, rootPc, scoreFormula, tabOn, slow, bpm, pulseOf(rhythmId, slow, brokenOffsets).half, picks, spelling, line?.slides ?? null);
  const rowH = isLandscape
    ? Math.max(
        showScore ? LANDSCAPE_ROW_MIN : 26,
        Math.min(34, Math.floor((height - insets.top - tabBarH - bottomChrome - 52 - 22 - 8 - (showScore ? layout.height + 6 : 0)) / 6)),
      )
    : 34;

  // Tempo is in beats (quarter notes) per minute; each exercise has its own ceiling (its fastest notes stay playable).
  const pulse = pulseOf(rhythmId, slow, brokenOffsets);
  // Count-in (Réglages › Exercices, E2): no count-in, 2 bars, or 1 bar (half of it under 70).
  const { beats: countBeats, offset: countOffset } = countIn(settings.countIn, bpm, pulse.barPulses);
  const commitBpm = useCallback(
    (text: string) => {
      const n = parseInt(text, 10);
      const v = Math.max(MIN_BPM, Math.min(maxBpm, Number.isFinite(n) ? n : 80));
      setBpm(v);
      setBpmText(String(v));
    },
    [maxBpm],
  );
  // 1.121: the tempo is the app's (no more a comfortable tempo per exercise, no more lowering it when an exercise is
  // faster): an exercise whose ceiling is lower plays at its ceiling, the shared value stays.

  // The best tempo held, per exercise, key and pace (M5): Accueil and the tempo sheet show it.
  const recordKey = presetId ? `${presetId}|${intervals ? `i${interval}` : rootPc}|${slow ? "s" : "n"}${gaps ? `|${gap}` : passages ? `|${passage}` : zigzag ? `|${zigzagCount}` : bertha ? `|${berthaForm}` : ""}` : null;
  const { beat, playing, preparing, stepIdx, pausedAt, active, stopAll, togglePlay, tapNote, onNotePress } = usePracticePlayback({
    sequence, bpm, maxBpm, slow, pulse, countBeats, countOffset, loop, metronome, speedOn, speedStep,
    volume: settings.volume, soundOnTap: settings.soundOnTap, recordKey, setRecords, commitBpm,
  });
  // Intervalles: only the pair being played is on the neck — the low note is the 1, the other its interval — and, in
  // outline, the pair to come.
  const pairMarks = useMemo(() => {
    if (!intervals || !spelling) return null;
    const { now, next } = pairAt(intervalPairs, stepIdx ?? pausedAt);
    const info = INTERVALS.find((i) => i.semi === interval)!;
    const out = new Map<string, ChordMark>();
    const put = (p: Pair, kind: "played" | "ghost") => {
      const at = intervalPairs.indexOf(p) * 2;
      const low = Math.min(...p.map((n) => n.midi));
      p.forEach((n, k) => {
        const root = n.midi === low;
        const key = cellKey(n.loc!.string, n.loc!.fret);
        if (out.has(key)) return;
        const label = settings.labelMode === "degree" ? (root ? "1" : info.label) : spelledName(spelling[at + k], settings.notation);
        out.set(key, { kind, degree: root ? "root" : interval === 12 ? "root" : degreeKeyFromNum(parseInt(info.label.replace(/\D/g, ""), 10)), label });
      });
    };
    put(now, "played");
    if (next !== now) put(next, "ghost");
    return out;
  }, [intervals, intervalPairs, spelling, interval, stepIdx, pausedAt, settings.labelMode, settings.notation]);
  // Enclosures: the position in one light colour, the tonic in red, and in violet the note being surrounded (ringed) with
  // the notes outside the scale around it.
  const goal = enclosure ? enclosureAt(enclosure, stepIdx ?? pausedAt ?? 0) : null;
  const goalFrom = goal?.from ?? 0;
  const goalAt = goal?.target ?? 0;
  const enclosureMarks = useMemo(() => {
    if (!enclosure || !spelling) return null;
    const out = new Map<string, ChordMark>();
    const inScale = new Map(formula.intervals.map((iv) => [pcOf(rootPc + iv.semi), iv.label]));
    const put = (i: number, m: Partial<ChordMark> = {}) => {
      const st = enclosure.steps[i];
      const degree = inScale.get(pcOf(st.midi));
      const label = settings.labelMode === "degree" && degree ? degree : spelledName(spelling[i], settings.notation);
      out.set(cellKey(st.loc!.string, st.loc!.fret), degree ? { kind: "played", degree: "root", label, plain: pcOf(st.midi) !== pcOf(rootPc), ...m } : { kind: "scale", degree: "root", label, colour: true });
    };
    enclosure.steps.forEach((st, i) => inScale.has(pcOf(st.midi)) && put(i));
    for (let i = goalFrom; i < goalAt; i++) put(i);
    put(goalAt, { colour: true });
    return out;
  }, [enclosure, spelling, formula, rootPc, goalFrom, goalAt, settings.labelMode, settings.notation]);
  // Majeure et Bertha: the scale of the moment, alone on the neck: the tonic of the key in red, and in violet what Bertha
  // changes (her notes outside the key).
  const berthaI = stepIdx ?? pausedAt ?? 0;
  const inBertha = !!bertha && berthaAt(berthaI);
  // Four notes before the change, the other scale shows itself: what comes in dashed amber, what goes pale (as in Improviser).
  const scaleSoon = !!bertha && berthaSoon(berthaI, sequence.length, repeat);
  const berthaMarks = useMemo(() => {
    if (!bertha) return null;
    const own = new Set(MAJOR.intervals.map((iv) => pcOf(rootPc + iv.semi)));
    const scale = (b: boolean) => {
      const notes = b ? bertha.bertha : bertha.major;
      const names = berthaSpelling({ steps: notes }, rootPc, berthaForm, settings.accidental);
      const root = b ? berthaRoot(rootPc, berthaForm) : rootPc;
      const degrees = new Map((b ? berthaFormula(berthaForm) : MAJOR).intervals.map((iv) => [pcOf(root + iv.semi), iv.label]));
      return new Map(
        notes.map((n, i) => {
          const pc = pcOf(n.midi);
          const label = settings.labelMode === "degree" ? degrees.get(pc)! : spelledName(names[i], settings.notation);
          return [cellKey(n.loc!.string, n.loc!.fret), { label, pc, root: pc === root }] as const;
        }),
      );
    };
    const now = scale(inBertha);
    const next = scaleSoon ? scale(!inBertha) : null;
    const out = new Map<string, ChordMark>();
    now.forEach(({ label, pc, root }, key) => {
      const fade = !!next && !next.has(key);
      out.set(key, own.has(pc) ? { kind: "played", degree: "root", label, plain: !root, fade } : { kind: "scale", degree: "root", label, colour: true, fade });
    });
    next?.forEach(({ label }, key) => now.has(key) || out.set(key, { kind: "incoming", degree: "root", label }));
    return out;
  }, [bertha, inBertha, scaleSoon, berthaForm, rootPc, settings.labelMode, settings.notation, settings.accidental]);
  const enclosureArcs = useMemo(() => (enclosure ? enclosureMoves(enclosure, goalFrom) : null), [enclosure, goalFrom]);
  // Trouver les passages (FS-114): the position the hand is in is lit, with its squares and its slides to the next one;
  // up the whole neck, the whole way is lit at once.
  // Gamme en zigzag (FS-113): the position played, and the arrow along the E string to the next one.
  const zig = useMemo(() => (zigzag && line ? zigzagView(line, stepIdx ?? pausedAt ?? 0) : null), [zigzag, line, stepIdx, pausedAt]);
  const zigBox = zig?.box ?? null;
  const zigGo = zig?.crossing ?? null;
  const zigKey = zigGo?.i ?? -1;
  const boxAt = line ? line.at[stepIdx ?? pausedAt ?? 0] : 0;
  const goingBack = !!line && (stepIdx ?? pausedAt ?? 0) >= line.turn; // the whole neck: the way down has its own slides
  const windowRange = useMemo(() => {
    if (enclosure && plan.windowRange) return enclosureView(enclosure, plan.windowRange);
    if (bertha && plan.windowRange) {
      const frets = [...bertha.major, ...bertha.bertha].map((n) => n.loc!.fret);
      const cells = new Set((inBertha ? bertha.bertha : bertha.major).map((n) => cellKey(n.loc!.string, n.loc!.fret)));
      return { ...plan.windowRange, cells, from: Math.min(plan.windowRange.min, ...frets), reach: Math.max(plan.windowRange.max, ...frets) };
    }
    if (!line) return plan.windowRange;
    if (zig) return { min: Math.min(zig.box.min, zigGo?.to ?? zig.box.min), max: zig.box.max, cells: zig.cells, reach: zigGo ? zigGo.to : undefined };
    const cells = new Set<string>();
    if (passage !== "pair") {
      (goingBack ? line.steps.slice(line.turn - 1) : line.steps.slice(0, line.turn)).forEach((st) => cells.add(cellKey(st.loc!.string, st.loc!.fret)));
      if (goingBack) line.boxes[0].rows[5].forEach((f) => cells.add(cellKey(5, f))); // the first note, left out of a loop
      const fr = line.steps.map((st) => st.loc!.fret);
      return { min: Math.min(...fr), max: Math.max(...fr), cells, noColumns: true };
    }
    const box = line.boxes[boxAt];
    box.rows.forEach((row, st) => row.forEach((f) => cells.add(cellKey(st, f))));
    // The note the slide of the exercise reaches is lit too, and kept in view.
    const next = lineSlides(line).find((x) => (boxAt === 0 ? x.to > x.from : x.to < x.from))!;
    cells.add(cellKey(next.string, next.to));
    return { min: box.min, max: box.max, cells, reach: next.to };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the zigzag view changes with its position and its arrow, not at each note
  }, [bertha, inBertha, enclosure, line, plan.windowRange, passage, boxAt, goingBack, zigBox, zigKey]);
  const drawing = useMemo(() => {
    if (!line) return null;
    if (zigzag) return { squares: [], slides: zigGo ? [{ string: zigGo.string, from: zigGo.from, to: zigGo.to, strong: true }] : [] };
    const played = lineSlides(line);
    if (passage !== "pair") {
      const used = new Set(line.steps.map((st) => cellKey(st.loc!.string, st.loc!.fret)));
      return {
        squares: line.boxes.slice(0, 3).flatMap((b) => squares(rootPc, b)).filter((q) => used.has(cellKey(q.string, q.fret)) && used.has(cellKey(q.string - 1, q.fret + q.shift))),
        slides: played.filter((x) => x.to < x.from === goingBack).map((x) => ({ ...x, strong: true })),
      };
    }
    const slides = boxAt === 0 ? passagesUp(line.boxes[0], line.boxes[1]) : played.filter((x) => x.to < x.from);
    return { squares: squares(rootPc, line.boxes[boxAt]), slides: slides.map((x) => ({ ...x, strong: played.some((y) => sameSlide(x, y)) })) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- same
  }, [line, passage, boxAt, rootPc, goingBack, zigzag, zigKey]);
  const nextCells = useMemo(() => groupCells(sequence, groupSize, stepIdx, beat), [groupSize, stepIdx, beat, sequence]);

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
    [pos, boxes.length, hasSecond, setPosition, setVariants],
  );

  const arpSymbol = sym((twoStrings ? TRIAD_TYPES.find((t) => t.id === arpTriad)! : ARP_TYPES.find((t) => t.id === arpType)!).symbol);
  const empty = sequence.length === 0;
  const stringChips = stringSets.map((st, i) => (
    <Chip key={i} testID={`hz-strings-${i}`} label={stringSetName(st)} selected={setI === i} onPress={() => setSetIdx(i)} />
  ));

  const arpTypeChips = twoStrings ? TRIAD_TYPES.map((t) => (
    <Chip key={t.id} testID={`arp-triad-${t.id}`} label={`${nameOf(rootPc)}${sym(t.symbol)}`} selected={arpTriad === t.id} onPress={() => setArpTriad(t.id)} />
  )) : ARP_TYPES.map((t) => (
    <Chip key={t.id} testID={`arp-type-${t.id}`} label={`${nameOf(rootPc)}${sym(t.symbol)}`} selected={arpType === t.id} onPress={() => setArpType(t.id)} />
  ));

  const [pairA, pairB] = pairRoots(rootPc);
  const pairStyleChips = PAIR_STYLES.map((st) => (
    <Chip key={st.id} testID={`pair-style-${st.id}`} label={tr(st.name)} selected={pairStyle === st.id} onPress={() => setPairStyle(st.id)} />
  ));

  // The played / touched note isn't written out (it goes too fast during the sequence): only a route problem is.
  const infoContent = empty ? (
    <Text style={styles.infoMeta} numberOfLines={1}>
      {horizontal ? tr("Parcours impossible sur ces cordes.") : passages ? tr("Ce chemin ne tient pas sur ton manche : change de départ.") : tr("Position trop courte : essayez 1/2.")}
    </Text>
  ) : null;

  // ---- What each pill says: the screen shows everything that is set ----
  // Enchaînement d'arpèges: a line is named by the degree it starts on, 1/2 and 2/2 when it has two places on the neck.
  const chain = chains[chainI];
  const chainPlaces = chain ? chains.filter((x) => x.num === chain.num).length : 0;
  const chainBadge = chain ? tr(CHAIN_START[chain.num], { n: chain.label.replace(/b/g, "♭") }) + (chainPlaces > 1 ? ` · ${chainKey(chains, chainI) > 10 ? 2 : 1}/${chainPlaces}` : "") : "";
  const shapeNow = arpShapesOf(arpType)[arpShape];
  const shapeName = shapeNow.start ? tr(CHAIN_START[shapeNow.start.num], { n: shapeNow.start.label.replace(/b/g, "♭") }) : tr("Schéma {name}", { name: tr(shapeNow.name!) });
  const arpBadge = horizontal ? chainBadge : shapeName + (arpList.length > 1 ? ` · ${arpV + 1}/${arpList.length}` : "");
  const pairBadge = passages && routes.length ? `Pos. ${routes[routeAt].from.pos + 1} → ${routes[routeAt].to.pos + 1}` : "";
  const zigBadge = zig ? (stepIdx ?? pausedAt) !== null ? `Pos. ${zig.box.pos + 1} ${zig.up ? "↑" : "↓"}` : tr("Départ pos. {n}", { n: zig.box.pos + 1 }) : "";
  // Majeure et Bertha: the scale being played, by its chord.
  const berthaChord = (id: typeof berthaForm) => { const root = berthaRoot(rootPc, id); return `${nameOf(root)}${sym(BERTHA_FORMS.find((x) => x.id === id)!.symbol)}`; };
  const scaleLabel = (b: boolean) => (b ? `${berthaChord(berthaForm)} · Bertha` : `${nameOf(rootPc)} ${tr("majeure")}`);
  const positionBadge = bertha ? `${scaleLabel(inBertha)}${scaleSoon ? ` → ${scaleLabel(!inBertha)}` : ` · Pos. ${pos + 1}${hasSecond[pos] ? ` · ${variant + 1}/2` : ""}`}` : zigzag ? zigBadge : passages ? pairBadge : intervals ? tr("Case {n}", { n: intervalFret }) : arp ? arpBadge : horizontal ? (nStrings === 1 ? stringSetName(stringSets[setI]) : tr("Horizontal · {strings}", { strings: stringSetName(stringSets[setI]) })) : (hasSecond[pos] ? `Pos. ${pos + 1} · ${variant + 1}/2` : `Pos. ${pos + 1}`);
  const scaleExercise = defOf(exerciseId, brokenOffsets);
  const preset = PRESETS.find((p) => p.id === presetId);
  const brokenLabel = brokenOffsets ? `${tr("Gamme brisée")} ${brokenOffsets.map((o) => o + 1).join("")}` : null;
  const intervalName = interval === 6 ? tr("Triton") : intervalTitle(INTERVALS.find((i) => i.semi === interval)!.id);
  const exerciseTitle = brokenLabel ?? (preset ? tr(preset.name) : pairs
    ? tr("Paires de triades")
    : arp
      ? twoStrings
        ? tr("3 sons sur 2 cordes")
        : tr("Arpèges 4 sons")
      : tr(scaleExercise.name));
  // Landscape: short labels, so that the whole header fits on one row next to the tab bar.
  const exerciseShort = brokenLabel ?? (bertha ? tr("Bertha") : enclosure ? tr("Enclosures") : zigzag ? tr("Zigzag") : passages ? tr("Passages") : intervals ? tr("Intervalles") : pairs ? tr("Paires") : arp ? (twoStrings ? tr("Triades 2 cordes") : tr("Arpèges")) : tr(scaleExercise.name));
  const whereShort = intervals ? positionBadge : arp
      ? horizontal
        ? chainBadge
        : shapeName
      : horizontal
        ? stringSetName(stringSets[setI])
        : (hasSecond[pos] ? `Pos. ${pos + 1} · ${variant + 1}/2` : `Pos. ${pos + 1}`);
  const modeLabel = line || bertha ? tr("Relier les positions") : !pairs ? (horizontal ? tr("Horizontal") : tr("Sur une position")) : null;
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
  // The « Théorie » page (aide): the title opens it, broken scales included (their motif: the Réglages pill, FS-90).
  const [theoryOpen, setTheoryOpen] = useState(false);
  const theoryOk = hasTheory(presetId);
  const onTitle = () => (theoryOk ? setTheoryOpen(true) : setSheet("exercise"));
  const theoryI = theoryOk ? (
    <Pressable ref={tourRef("theory-i")} testID="open-theory" onPress={() => setTheoryOpen(true)} hitSlop={8} accessibilityLabel={tr("Théorie")} style={styles.theoryI}>
      <Text style={styles.theoryIText}>i</Text>
    </Pressable>
  ) : null;
  // What the exercise is: in its sheet, and on the screen behind the « i » of the header.
  const exerciseHint = (
    <>
        {bertha
          ? tr("Huit notes de la gamme majeure, puis huit notes de Bertha, et ainsi de suite. La ligne ne saute jamais : au changement, va sur la note voisine. En violet, les notes que Bertha ajoute. Quatre notes avant le changement, la gamme qui vient apparaît en pointillés et ce qui part s’efface.")
          : enclosure
          ? tr("Descends jusqu’à une case au-dessus de la note visée, saute sur la note de la gamme juste en dessous, et remonte case par case. Puis passe à la note suivante.")
          : zigzag
          ? tr("Monte une position, continue sur la corde de Mi aigu jusqu’à la suivante et redescends-la ; sur le Mi grave, continue jusqu’à celle d’après et remonte.")
          : passages
          ? passage === "pair"
            ? tr("Monte la position ; au 5, glisse sur le 6 dans la position suivante et monte jusqu’au bout. En redescendant, glisse du 7 au 6 et finis où tu as commencé.")
            : tr("Deux cordes, un glissé, deux cordes, un glissé : le même geste te fait remonter tout le manche, puis redescendre jusqu’à la première note.")
          : intervals
          ? tr("Le même intervalle depuis la même case, de corde en corde : la forme change quand on passe par la corde de Si.")
          : pairs
          ? tr("Les triades majeures des degrés IV et V de la tonalité ({a} et {b}), à travers les renversements, dans une position de la gamme majeure. Aussi valable en mineur mélodique.", { a: nameOf(pairA), b: nameOf(pairB) })
          : twoStrings
            ? tr("La même forme de triade sur Mi-La, Ré-Sol puis Si-Mi, une octave plus haut à chaque fois. Les flèches changent la note de départ : fondamentale, tierce ou quinte.")
            : arp
              ? horizontal
                ? tr("Deux notes par corde, du Mi grave au Mi aigu : l’arpège monte le plus haut possible en 12 notes, puis redescend par le même chemin. Les flèches changent la note de départ.")
                : tr("5 schémas · ∆7, 7, m7, Ø · le °7 de Bertha")
              : horizontal && exerciseId !== "string"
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
    </>
  );

  // Gamme par intervalles: the gap; along the neck it is chosen with the strings, in one sheet behind one pill.
  const gapChips = (
    <View style={styles.intervalGrid} testID="gap-selector">
      {INTERVAL_IDS.map((id) => (
        <Chip key={id} testID={`gap-${id}`} label={tr(defOf(id).name)} selected={gap === id} onPress={() => setGap(id)} />
      ))}
    </View>
  );
  const gapWhere = gaps && horizontal ? `${tr(defOf(gap).name)} · ${stringSetName(stringSets[setI])}` : null;
  const slideName = (id: NeckRouteId) => id.replace("-", " → ");
  const zigzagLabel = (n: number) => (n ? tr("{n} positions", { n }) : tr("Tout le manche"));
  const berthaLabel = (id: typeof berthaForm) => `${berthaChord(id)} → ${nameOf(rootPc)}`;
  const whereSheet = bertha ? (
    <>
      <View style={styles.intervalGrid} testID="bertha-selector">
        {BERTHA_FORMS.map((x) => (
          <Chip key={x.id} testID={`bertha-${x.id}`} label={berthaLabel(x.id)} selected={berthaForm === x.id} onPress={() => busily(() => setBerthaForm(x.id))} />
        ))}
      </View>
      <Text style={styles.hint}>{tr(berthaForm === "dominant" ? "Sur l’accord de dominante : demi-ton / ton. Elle ajoute la ♭9, la ♯9 et la ♯11." : "Sur la tonique : ton / demi-ton. C’est la gamme de l’accord diminué qui se résout sur place.")}</Text>
    </>
  ) : zigzag ? (
    <View style={styles.intervalGrid} testID="zigzag-selector">
      {ZIGZAG_COUNTS.map((n) => (
        <Chip key={n} testID={`zigzag-${n || "all"}`} label={zigzagLabel(n)} selected={zigzagCount === n} onPress={() => busily(() => setZigzagCount(n))} />
      ))}
    </View>
  ) : passages ? (
    <>
      <SectionLabel>{tr("Exercice")}</SectionLabel>
      <View style={styles.intervalGrid} testID="passage-selector">
        <Chip testID="passage-pair" label={tr("Aller-retour entre 2 positions")} selected={passage === "pair"} onPress={() => busily(() => setPassage("pair"))} />
        {NECK_ROUTES.map((r) => (
          <Chip key={r.id} testID={`passage-${r.id}`} label={tr("Tout le manche, glissés {s} (départ position {p})", { s: slideName(r.id), p: r.start + 1 })} selected={passage === r.id} onPress={() => busily(() => setPassage(r.id))} />
        ))}
      </View>
    </>
  ) : arp ? null : horizontal ? (
    <>
      {gaps ? <><SectionLabel>{tr("Intervalle")}</SectionLabel>{gapChips}</> : null}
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
        {exerciseId === "string" ? (
          <>
            <Chip testID="hz-extent-twelve" label={tr("Jusqu’à la case 12")} selected={extent !== "all"} onPress={() => setExtent("octave")} />
            <Chip testID="hz-extent-all" label={tr("Tout le manche")} selected={extent === "all"} onPress={() => setExtent("all")} />
          </>
        ) : EXTENTS.map((e) => (
          <Chip key={e.id} testID={`hz-extent-${e.id}`} label={tr(e.name)} selected={extent === e.id} onPress={() => setExtent(e.id)} />
        ))}
      </ChipRow>
    </>
  ) : null;
  // FS-50: positions and arpeggio shapes change with the arrows on the neck; « Départ » is in the display sheet.
  const startBlock =
    !line && !intervals && !pairs && !bertha && !enclosure && !twoStrings && !horizontal ? (
      <>
        <SectionLabel>{tr("Départ")}</SectionLabel>
        <ChipRow testID={arp ? "arp-start-selector" : "start-selector"}>
          <Chip testID={arp ? "arp-start-lowest" : "start-lowest"} label={tr("Note la plus grave")} selected={!startOnRoot} onPress={() => setStartOnRoot(false)} />
          <Chip testID={arp ? "arp-start-root" : "start-root"} label={tr("Tonique")} selected={startOnRoot} onPress={() => setStartOnRoot(true)} />
        </ChipRow>
      </>
    ) : null;
  const hasWhere = !!whereSheet; // horizontal (cordes)
  // The arrows follow the neck, from the nut to the body (the 2/2, an octave up, come after Pos. 5).
  const posSteps = useMemo(() => positionSteps(boxes, hasSecond), [boxes, hasSecond]);
  const arrows = zigzag ? "start" : passages ? (passage === "pair" && routes.length > 1 ? "route" : null) : intervals ? "fret" : arp && horizontal ? "chain" : arp ? "shape" : !horizontal && posSteps.length > 0 ? "position" : null;
  // Arpeggio shapes and their placements (1/2, 2/2), in the order of the neck too: the lowest fret first.
  const shapeSteps = useMemo(() => {
    if (!arp || horizontal) return [];
    const out: { s: number; v: number; at: number }[] = [];
    arpShapesOf(arpType).forEach((_, s) => {
      const list = arpShapePlacements(arpType, s, rootPc);
      list.forEach((notes, v) => out.push({ s, v, at: Math.min(...notes.map((n) => n.loc.fret)) }));
    });
    return out.sort((a, b) => a.at - b.at || a.s - b.s);
  }, [arp, horizontal, arpType, rootPc, settings.fretCount]);
  // No wrap: at an end there is no arrow (FS-50).
  const posAt = Math.max(0, posSteps.findIndex((st) => st.p === pos && st.v === variant));
  const shapeAt = Math.max(0, shapeSteps.findIndex((st) => st.s === arpShape && st.v === arpV));
  const fretAt = intervalFrets.indexOf(intervalFret);
  const hasPrev = arrows === "start" ? startAt > 0 : arrows === "route" ? routeAt > 0 : arrows === "fret" ? fretAt > 0 : arrows === "chain" ? chainI > 0 : arrows === "shape" ? shapeAt > 0 : posAt > 0;
  const hasNext = arrows === "start" ? startAt < starts.length - 1 : arrows === "route" ? routeAt < routes.length - 1 : arrows === "fret" ? fretAt < intervalFrets.length - 1 : arrows === "chain" ? chainI < chains.length - 1 : arrows === "shape" ? shapeAt < shapeSteps.length - 1 : posAt < posSteps.length - 1;
  const stepBy = (d: number) => {
    if (arrows === "start") return setZigzagFrom(placeKey(starts, Math.max(0, Math.min(starts.length - 1, startAt + d))));
    if (arrows === "route") return setPassageFrom(routeKey(routes, Math.max(0, Math.min(routes.length - 1, routeAt + d))));
    if (arrows === "fret") return setIntervalFret(intervalFrets[fretAt + d] ?? intervalFret);
    if (arrows === "chain") return (twoStrings ? setTriadFrom : setChainFrom)(chainKey(chains, Math.max(0, Math.min(chains.length - 1, chainI + d))));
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
      {brokenOffsets ? brokenSheet : null}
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

  // Intervalles (FS-11): the interval takes the place of the key and the scale.
  const intervalPill = <Pill testID="pill-interval" label={intervalName} accent onPress={() => setSheet("interval")} />;

  // Gamme par intervalles: the scale keeps its pill; on a position the gap has its own.
  const gapPill = gaps && !horizontal ? <Pill testID="pill-gap" label={tr(defOf(gap).name)} onPress={() => setSheet("gap")} /> : null;
  // Its scales: three; the modes have the same pairs as their major, which the sheet says.
  const sameNotes = (gaps || passages) && scaleId === "major" ? sameNotesAsMajor(rootPc).map((m) => `${nameOf(m.rootPc)} ${tr(SCALES.find((x) => x.id === m.scaleId)!.name).toLowerCase()}`).join(", ") : null;

  const passageLabel = bertha ? berthaLabel(berthaForm) : zigzag ? zigzagLabel(zigzagCount) : passages ? (passage === "pair" ? tr("Aller-retour") : `${tr("Tout le manche")} · ${slideName(passage)}`) : null;

  // ---- The pills: one per setting, each opens only that setting ----
  const pills = (
    <>
      {intervals ? intervalPill : pairs ? (
        <Pill testID="pill-key" label={keyLabel} accent onPress={() => setKeyOpen(true)} />
      ) : (
        <Pill testID={arp ? "pill-arp-type" : "pill-scale"} label={keyModeLabel(false)} accent onPress={() => setSheet(arp ? "arpType" : "scale")} />
      )}
      {gapPill}
      {hasWhere ? <Pill testID="pill-where" label={passageLabel ?? gapWhere ?? positionBadge} onPress={() => setSheet("where")} /> : null}
      {pairs ? <Pill testID="pill-variant" label={tr(PAIR_STYLES.find((p) => p.id === pairStyle)!.name)} onPress={() => setSheet("variant")} /> : null}
      <Pill testID="pill-display" label={tr("Réglages")} icon="sliders" onPress={() => setSheet("display")} />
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
      {/* 1.123: the same button and panel as in landscape (TransportButton), as a wide bar button. */}
      <TransportButton
        testID="tempo-button"
        variant="bar"
        bpm={bpm}
        min={MIN_BPM}
        max={maxBpm}
        onBpm={(v) => commitBpm(String(v))}
        loop={loop}
        onLoop={setLoop}
        metronome={metronome}
        onMetronome={setMetronome}
        count={beat}
        sub={tr(slow ? paceNotes[0] : paceNotes[1])}
        pace={{ slow, onChange: setSlow, perBeat: exercise.perBeat }}
        speed={{ on: speedOn, onToggle: setSpeedOn, step: speedStep, onStep: setSpeedStep }}
        record={recordKey ? records[recordKey] ?? null : null}
      />
      {stopButton(false)}
      <Pressable ref={tourRef("play")} testID="fingering-play" onPress={togglePlay} style={({ pressed }) => [styles.playBig, pressed && styles.pressed, empty && styles.dim]} accessibilityLabel={playing ? tr("Pause") : pausedAt !== null ? tr("Reprendre") : tr("Jouer")}>
        {preparing ? <GuitarLoader size={30} ink={colors.onBrandPrimary} /> : playing ? <Pause size={22} color={colors.onBrandPrimary} weight="fill" /> : <Play size={22} color={colors.onBrandPrimary} weight="fill" />}
      </Pressable>
    </View>
  );


  const score = showScore ? <Score layout={layout} activeIndex={stepIdx} onNotePress={tapNote} testID="fingering-score" /> : null;

  return (
    <InfoScope>
    <View style={[styles.screen, { paddingLeft: insets.left, paddingRight: insets.right }]} testID="fingering-screen">
      <StudioBackground />
      {isLandscape ? (
        // Landscape: one row aligned with the tab bar — exercise, key, scale, position… then tempo + play.
        <View ref={tourRef("header")} collapsable={false} style={[styles.header, styles.headerLandscape, { paddingTop: insets.top + spacing.xs, paddingLeft: Math.max(insets.left, spacing.lg) - insets.left, paddingRight: LANDSCAPE_NAV_W + spacing.md }]}>
<Pressable testID="back-to-library" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("Exercices")} hitSlop={6}>
            <CaretLeft size={20} color={colors.onSurface} weight="bold" />
          </Pressable>
          <Pressable testID="open-exercise" onPress={onTitle} style={({ pressed }) => [styles.titleRow, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={[styles.title, styles.titleCompact]} testID="fingering-title" numberOfLines={1}>
              {exerciseShort}
            </Text>
          </Pressable>
          {theoryI}
          {pairs ? <KeyButton rootPc={rootPc} nameOf={nameOf} onChange={setRootPc} /> : null}
          <View style={styles.headerPills}>
            <PillRow inset={false}>
              {intervals ? intervalPill : pairs ? null : (
                <Pill testID={arp ? "pill-arp-type" : "pill-scale"} label={keyModeLabel(true)} accent onPress={() => setSheet(arp ? "arpType" : "scale")} />
              )}
              {gapPill}
              {hasWhere ? <Pill testID="pill-where" label={passageLabel ?? gapWhere ?? whereShort} onPress={() => setSheet("where")} /> : null}
              {pairs ? <Pill testID="pill-variant" label={pairStyle === "alt" ? tr("Alterné") : pairStyle === "up" ? "Up" : "Down"} onPress={() => setSheet("variant")} /> : null}
            </PillRow>
            {infoContent}
          </View>
          {/* Landscape: no room under the score — this button opens the sheet with the description, the legend and the settings. */}
          <SheetButton tour onPress={() => setSheet("exercise")} testID="fingering-info-btn" />
          <View ref={tourRef("playbar")} collapsable={false} style={styles.transportPill} testID="transport-pill">
            {/* 1.120: one compound button (loop, metronome, pace, tempo, speed trainer) — its panel opens under it. */}
            <TransportButton
              testID="tempo-button"
              bpm={bpm}
              min={MIN_BPM}
              max={maxBpm}
              onBpm={(v) => commitBpm(String(v))}
              loop={loop}
              onLoop={setLoop}
              metronome={metronome}
              onMetronome={setMetronome}
              count={beat}
              pace={{ slow, onChange: setSlow, perBeat: exercise.perBeat }}
              speed={{ on: speedOn, onToggle: setSpeedOn, step: speedStep, onStep: setSpeedStep }}
            />
            {stopButton(true)}
            <Pressable ref={tourRef("play")} testID="fingering-play" onPress={togglePlay} style={({ pressed }) => [styles.playRound, pressed && styles.pressed, empty && styles.dim]} accessibilityLabel={playing ? tr("Pause") : pausedAt !== null ? tr("Reprendre") : tr("Jouer")}>
              {preparing ? <GuitarLoader size={26} ink={colors.onBrandPrimary} /> : playing ? <Pause size={20} color={colors.onBrandPrimary} weight="fill" /> : <Play size={20} color={colors.onBrandPrimary} weight="fill" />}
            </Pressable>
          </View>
        </View>
      ) : (
        <View ref={tourRef("header")} collapsable={false} style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable testID="back-to-library" onPress={onBack} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]} accessibilityLabel={tr("Exercices")} hitSlop={6}>
            <CaretLeft size={20} color={colors.onSurface} weight="bold" />
          </Pressable>
          {/* The title is the exercise: touching it tells what the exercise is. */}
          <Pressable testID="open-exercise" onPress={onTitle} style={({ pressed }) => [styles.headerText, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={styles.kicker}>{modeLabel ? `${tr("S’exercer")} · ${modeLabel}` : tr("S’exercer")}</Text>
            <View ref={tourRef("title")} collapsable={false} style={styles.titleRow}>
              <Text style={[styles.title, { flexShrink: 1 }]} testID="fingering-title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {exerciseTitle}
              </Text>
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
          marks={pairMarks ?? enclosureMarks ?? berthaMarks}
          arcs={enclosureArcs}
          passages={drawing}
          labelMode={settings.labelMode}
          showNeutral={false}
          nameOf={nameOf}
          activeMidi={active}
          labels={fingerLabels}
          onNotePress={onNotePress}
        />
        {arrows ? <NeckArrows label={positionBadge} onPrev={() => stepBy(-1)} onNext={() => stepBy(1)} hasPrev={hasPrev} hasNext={hasNext} testID="fingering-position-arrows" tour low={zigzag || !!enclosure || !!bertha || arrows === "chain"} /> : null}
      </View>

      {isLandscape ? (
        score
      ) : (
        // The middle gives way to the play bar: on a small screen it shrinks and scrolls, the bar stays above the menu.
        <ScrollView style={styles.middle} showsVerticalScrollIndicator={false} testID="practice-middle">
          {horizontal || line ? <RotateHint /> : null}
          {score}
          {/* Behind the « i »: what the exercise is, and (FS-85) what the numbers on the neck and the strokes on the score mean. */}
          {infoShown ? (
            <>
              <InfoNote style={styles.legend} testID="exercise-hint">
                {exerciseHint}
              </InfoNote>
              {showFingers || (showPicks && showScore) ? (
                <InfoNote style={styles.legend} testID="fingers-legend">
                  {[showFingers ? tr(FINGER_LEGEND) : null, showPicks && showScore ? tr("médiator : ⊓ aller · V retour") : null].filter(Boolean).join("  —  ")}
                </InfoNote>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      )}

      {!isLandscape ? (
        <View collapsable={false} style={[styles.bottom, { paddingBottom: bottomChrome + spacing.sm }]}>
          {infoContent ? (
            <View style={styles.bottomRow} testID="fingering-info">
              {infoContent}
            </View>
          ) : null}
          {playbackBar}
        </View>
      ) : null}

      <KeyWheel visible={keyOpen} rootPc={rootPc} nameOf={nameOf} onClose={() => setKeyOpen(false)} onChange={setRootPc} />

      <Sheet visible={sheet === "exercise"} onClose={closeSheet} title={exerciseTitle} testID="exercise-sheet">
        {exerciseSheet}
        {/* Landscape: no "Réglages" pill, its settings are here. */}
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
        title={gaps || passages || bertha ? tr("Tonalité et gamme") : tr("Tonalité et mode")}
        only={enclosure ? enclosureScales() : passages || bertha ? ["major"] : gaps ? INTERVAL_SCALES : undefined}
        extra={sameNotes ? <Text testID="same-notes" style={styles.hint}>{tr(passages ? "{major} a les mêmes passages que {modes} : seul le départ change." : "{major} a les mêmes intervalles que {modes} : seul le départ change.", { major: `${nameOf(rootPc)} ${tr(formula.name).toLowerCase()}`, modes: sameNotes })}</Text> : undefined}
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
      <Sheet visible={sheet === "where"} onClose={closeSheet} title={bertha ? tr("Où placer Bertha") : zigzag ? tr("Étendue") : passages ? tr("Trouver les passages") : gapWhere ? tr("Intervalle et cordes") : tr("Cordes")} testID="where-sheet">
        {whereSheet}
      </Sheet>
      <Sheet visible={sheet === "gap"} onClose={closeSheet} title={tr("Intervalle")} testID="gap-sheet">
        {gapChips}
      </Sheet>
      <Sheet visible={sheet === "interval"} onClose={closeSheet} title={tr("Intervalle")} testID="interval-sheet">
        <View style={styles.intervalGrid} testID="interval-selector">
          {INTERVALS.map((i) => (
            <Chip key={i.id} testID={`interval-${i.semi}`} label={i.semi === 6 ? tr("Triton") : intervalTitle(i.id)} selected={interval === i.semi} onPress={() => setInterval(i.semi)} />
          ))}
        </View>
      </Sheet>
      <Sheet visible={sheet === "variant"} onClose={closeSheet} title={tr("Variante")} testID="variant-sheet">
        <ChipRow testID="pair-style-selector">{pairStyleChips}</ChipRow>
      </Sheet>
      <Sheet visible={sheet === "display"} onClose={closeSheet} title={tr("Réglages")} testID="display-sheet">
        {displaySheet}
      </Sheet>
      <TheoryScreen id={theoryOpen ? presetId : null} onClose={() => setTheoryOpen(false)} onStart={() => undefined} />
      <Tour on="scale" />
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
  intervalGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  headerLandscape: { gap: spacing.sm, paddingBottom: spacing.xs, minHeight: 48 },
  headerPills: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  // Tempo + play grouped in one pill (landscape header).
  // Landscape: metronome + play grouped in one rounded square, same look as the setting pills.
  transportPill: { flexDirection: "row", alignItems: "center", gap: 6, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceTertiary, flexShrink: 0 },
  playRound: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  kicker: { fontFamily: fonts.text, fontSize: 12, color: c.onSurfaceTertiary },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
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
  middle: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  legend: { fontFamily: fonts.text, fontSize: 11, color: c.onSurfaceTertiary, textAlign: "center", paddingHorizontal: spacing.lg, marginTop: 2 },
  hint: { fontFamily: fonts.text, fontSize: 13, color: c.onSurfaceTertiary, paddingHorizontal: spacing.lg, marginTop: spacing.xs },
  motifRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  motifSlot: { width: 34, height: 38, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  motifSlotOn: { borderColor: c.brandPrimary, backgroundColor: c.amberTint },
  motifSlotNext: { borderColor: c.brandPrimary, borderStyle: "dashed" },
  motifSlotText: { fontFamily: fonts.display, fontSize: 18, fontWeight: "700", color: c.onSurface },
  motifPreview: { flex: 1, marginLeft: spacing.sm, fontFamily: fonts.text, fontSize: 13, fontWeight: "600", color: c.onSurfaceSecondary },
}));
