// S'exercer : des réglages d'un exercice aux notes jouées (fonctions pures, sorties de app/(tabs)/doigte.tsx).
import {
  arpFormula,
  arpShapesOf,
  arpChains,
  arpShapePlacements,
  triadChains,
  triadFormula,
  type ArpChain,
  type TriadId,
  arpUpDown,
  arpWindow,
  type ArpNote,
  type ArpTypeId,
} from "./arpeggios";
import {
  BROKEN_PATTERNS,
  buildExercise,
  buildHorizontalGroups,
  positionLadder,
  routeWindow,
  stringCountsFor,
  stringSetsFor,
  type ExerciseId,
  type Extent,
} from "./exercises";
import { acrossStrings, startFrets, type Pair } from "./intervals";
import { neckRoute, pairRoutes, roundTrip, type LinkedPosition, type NeckRouteId, type PairRoute, type PassageLine } from "./passages";
import { berthaLine, type BerthaForm } from "./bertha";
import { enclosureLine } from "./enclosures";
import { stringGroups } from "./strings";
import { zigzag as zigzagLine, zigzagStarts } from "./zigzag";
import { boxVariant, cellKey, hasFullSecond, scaleBoxes, type BoxWindow, type Formula, type PathStep } from "./theory";
import { MAJOR, PAIR_FORMULA, pairSequence, type PairStyle } from "./triadPairs";

export type PracticeSubject = "scale" | "arp" | "pairs" | "intervals" | "passages" | "zigzag" | "enclosures" | "bertha";

/** Gammes brisées : le motif joué (celui de la liste, ou le motif perso ; tant qu'il n'est pas tapé, le 1er de sa taille). */
export function brokenMotif(o: { subject: PracticeSubject; exerciseId: ExerciseId; brokenId: string; brokenSize: 3 | 4; custom: number[] }): number[] | undefined {
  // Only for a scale exercise: the arpeggios and the triad pairs keep exerciseId from the last scale card opened.
  if (o.subject !== "scale" || o.exerciseId !== "broken") return undefined;
  if (o.brokenId === "custom" && o.custom.length) return o.custom;
  return (BROKEN_PATTERNS.find((b) => b.id === o.brokenId && o.brokenId !== "custom") ?? BROKEN_PATTERNS.find((b) => b.offsets.length === o.brokenSize) ?? BROKEN_PATTERNS[0]).offsets;
}

export type PracticeChoice = {
  rootPc: number;
  formula: Formula;
  subject: PracticeSubject;
  exerciseId: ExerciseId;
  startOnRoot: boolean;
  brokenOffsets: number[] | undefined;
  /** Played in a loop (and not by the speed trainer): the exercise is built to chain with itself. */
  repeat: boolean;
  position: number;
  variants: number[];
  horizontal: boolean;
  setIdx: number;
  stringCount: number | null;
  extent: Extent;
  pairStyle: PairStyle;
  arpType: ArpTypeId;
  arpShape: number;
  arpVariant: number;
  /** Enchaînement d’arpèges: the line kept (see `chainKey`); null: the lowest one. */
  chainFrom: number | null;
  /** The same for Triade en octaves. */
  triadFrom: number | null;
  arpKind: "shapes" | "twoStrings";
  /** Triade en octaves. */
  arpTriad: TriadId;
  /** Intervalles: the half steps between the two notes, and the fret the hand is at. */
  interval: number;
  intervalFret: number;
  /** Trouver les passages: the round trip between two positions, or a way up the whole neck; `passageFrom`: see `routeKey`. */
  passage: PassageMode;
  passageFrom: number;
  /** Gamme en zigzag: the first position (see `placeKey`) and how many (0: as far as the neck goes). */
  zigzagFrom: number;
  zigzagCount: number;
  /** Majeure et Bertha: over the dominant or over the tonic. */
  berthaForm: BerthaForm;
  fretCount: number;
};

export type PassageMode = "pair" | NeckRouteId;

/** A position of a list, kept from one key to another: its number (0–4), + 5 for its second place on the neck. */
export const placeKey = (list: LinkedPosition[], i: number) => list[i].pos + 5 * list.slice(0, i).filter((p) => p.pos === list[i].pos).length;
/** Where a kept place is in the list of this key: itself, else the same position lower on the neck, else the first. */
const placeAt = (list: LinkedPosition[], key: number) => {
  const keys = list.map((_, i) => placeKey(list, i));
  return Math.max(0, keys.includes(key) ? keys.indexOf(key) : keys.indexOf(key % 5));
};
/** A line of Enchaînement d'arpèges, kept from one chord to another: the degree it starts on, + 10 for its second place on the neck. */
export const chainKey = (list: ArpChain[], i: number) => list[i].num + 10 * list.slice(0, i).filter((c) => c.num === list[i].num).length;
const chainAt = (list: ArpChain[], key: number | null) => {
  const keys = list.map((_, i) => chainKey(list, i));
  return key === null ? 0 : Math.max(0, keys.includes(key) ? keys.indexOf(key) : keys.indexOf(key % 10));
};
/** A pair of positions, kept by its first one. */
export const routeKey = (routes: PairRoute[], i: number) => placeKey(routes.map((r) => r.from), i);

/** Everything an exercise shows and plays, from its settings. */
export function practicePlan(c: PracticeChoice) {
  const arp = c.subject === "arp";
  const pairs = c.subject === "pairs"; // triad pairs (IV & V of the key, through a position of the major scale)
  const intervals = c.subject === "intervals"; // no key, no scale: rootPc and formula are not read
  const passages = c.subject === "passages"; // the major scale (rootPc), from one position to the next by a slide
  const zigzag = c.subject === "zigzag"; // up a position, down the next, changing on an E string
  const enclosures = c.subject === "enclosures"; // a position from top to bottom, every note surrounded
  const berthas = c.subject === "bertha"; // the major scale of a position, then the diminished one, in turn
  const { rootPc, formula, exerciseId, horizontal, startOnRoot, brokenOffsets } = c;
  // What is shown on the neck and written on the score: the scale, or the chord of the arpeggio.
  const twoStrings = arp && horizontal && c.arpKind === "twoStrings";
  const shown = pairs ? PAIR_FORMULA : twoStrings ? triadFormula(c.arpTriad) : arp ? arpFormula(c.arpType) : formula;
  // Arpeggios: 4 notes per beat; the triad on 2 strings: 3 notes per beat (triplets).
  const rhythmId: ExerciseId = passages || zigzag || enclosures || berthas ? "scale" : intervals ? "thirds" : pairs ? "triads" : arp ? (twoStrings ? "triads" : "sevenths") : exerciseId;

  const boxes = scaleBoxes(rootPc, pairs ? MAJOR : formula, true);
  const pos = Math.min(c.position, boxes.length - 1);
  // 2/2 (the same position an octave up) only where it fits on the neck and gives something to play.
  const hasSecond = boxes.map((b) => {
    if (!hasFullSecond(b, c.fretCount)) return false; // every note of the 1/2, an octave up
    const w = boxVariant(b, 1);
    if (arp || horizontal || twoStrings || enclosures || berthas) return true;
    const seq = pairs ? pairSequence(rootPc, w, c.pairStyle) : buildExercise(positionLadder(rootPc, formula, w), exerciseId, rootPc, startOnRoot, brokenOffsets);
    return seq.length > 0;
  });
  const variant = hasSecond[pos] ? (c.variants[pos] ?? 0) : 0;
  const positionWindow = boxVariant(boxes[pos], variant);

  // Horizontal mode: the chord groups stay on a set of adjacent strings and climb the neck.
  const stringCounts = stringCountsFor(exerciseId);
  const nStrings = c.stringCount !== null && stringCounts.includes(c.stringCount) ? c.stringCount : stringCounts[stringCounts.length - 1];
  const stringSets = stringSetsFor(exerciseId, nStrings);
  const setI = Math.min(c.setIdx, stringSets.length - 1);
  const frets = intervals ? startFrets(c.interval, c.fretCount) : [];
  const intervalFret = intervals ? Math.max(frets[0], Math.min(frets[frets.length - 1], c.intervalFret)) : 0;
  const intervalPairs: Pair[] = intervals ? acrossStrings(c.interval, intervalFret) : [];
  const hGroups = !horizontal
    ? []
    : exerciseId === "string"
      ? stringGroups(rootPc, formula, stringSets[setI].low, c.fretCount, c.extent)
      : buildHorizontalGroups(rootPc, formula, exerciseId, stringSets[setI], c.extent === "all" ? -1 : 0, c.extent);
  // Arpeggios: the shape in one position, or a line across the neck (horizontal).
  const chains = !arp || !horizontal ? [] : twoStrings ? triadChains(c.arpTriad, rootPc, c.fretCount) : arpChains(c.arpType, rootPc, c.fretCount);
  const chainI = chainAt(chains, twoStrings ? c.triadFrom : c.chainFrom);
  const arpShape = Math.min(c.arpShape, arpShapesOf(c.arpType).length - 1); // a °7 has four
  const arpList: ArpNote[][] = !arp || horizontal ? [] : arpShapePlacements(c.arpType, arpShape, rootPc);
  const arpV = Math.max(0, Math.min(c.arpVariant, arpList.length - 1));
  const arpNotes: ArpNote[] = horizontal ? (chains[chainI]?.notes ?? []) : (arpList[arpV] ?? []);
  const routes = passages ? pairRoutes(rootPc, c.fretCount) : [];
  const routeAt = placeAt(routes.map((r) => r.from), c.passageFrom);
  const starts = zigzag ? zigzagStarts(rootPc, formula, c.fretCount) : [];
  const startAt = placeAt(starts, c.zigzagFrom);
  const line: PassageLine | null = zigzag ? zigzagLine(rootPc, formula, c.fretCount, startAt, c.zigzagCount, c.repeat) : !passages ? null : c.passage === "pair" ? roundTrip(routes[routeAt], c.repeat) : neckRoute(rootPc, c.passage, c.fretCount, c.repeat);
  const windowRange: BoxWindow = intervals ? { ...routeWindow(intervalPairs), noColumns: false } : arp ? arpWindow(arpNotes, horizontal) : horizontal ? routeWindow(hGroups) : positionWindow;

  const ladder = positionLadder(rootPc, formula, positionWindow);
  const enclosure = enclosures ? enclosureLine(ladder, positionWindow) : null;
  const bertha = berthas ? berthaLine(rootPc, c.berthaForm, positionWindow, c.repeat) : null;
  const sequence: PathStep[] = bertha
    ? bertha.steps
    : enclosure
    ? enclosure.steps
    : passages || zigzag
    ? (line?.steps ?? [])
    : intervals
    ? intervalPairs.flat()
    : pairs
    ? pairSequence(rootPc, positionWindow, c.pairStyle)
    : arp
        ? arpUpDown(arpNotes, !horizontal && startOnRoot)
        : horizontal
          ? hGroups.flat()
          : buildExercise(ladder, exerciseId, rootPc, startOnRoot, brokenOffsets, c.repeat);

  return { bertha, arpShape, enclosure, passages, zigzag, starts, startAt, line, routes, routeAt, intervals, intervalPairs, intervalFret, intervalFrets: frets, arp, pairs, twoStrings, shown, rhythmId, boxes, pos, hasSecond, variant, positionWindow, stringCounts, nStrings, stringSets, setI, hGroups, chains, chainI, arpList, arpV, arpNotes, windowRange, ladder, sequence };
}
export type PracticePlan = ReturnType<typeof practicePlan>;

/** The group of notes being played (or about to be, during the count-in): ringed on the neck. */
export function groupCells(sequence: PathStep[], groupSize: number, stepIdx: number | null, beat: number | null): Set<string> | null {
  if (groupSize < 2) return null;
  const cur = stepIdx !== null ? stepIdx : beat !== null ? 0 : null;
  if (cur === null) return null;
  const start = Math.floor(cur / groupSize) * groupSize;
  const cells = new Set<string>();
  sequence.slice(start, start + groupSize).forEach((st) => st.loc && cells.add(cellKey(st.loc.string, st.loc.fret)));
  return cells;
}

/**
 * Count-in (Réglages › Exercices): none, 2 bars, or 1 bar — only its second half under 70 in 4/4 (« 3, 4 »), so the
 * wait stays short; 3/4 and 6/8 count the whole bar. `offset` is the first beat counted.
 */
export function countIn(setting: number, bpm: number, barPulses: number): { beats: number; offset: number } {
  const beats = setting === 0 ? 0 : setting === 2 ? 2 * barPulses : bpm < 70 && barPulses === 4 ? barPulses / 2 : barPulses;
  return { beats, offset: beats === barPulses / 2 ? barPulses / 2 : 0 };
}

/** Pause, or a note tapped: Play goes on from the start of that beat. */
export function beatStart(i: number, notesPerPulse: number, length: number): number {
  const per = Math.max(1, Math.round(notesPerPulse));
  return Math.min(length - 1, Math.floor(i / per) * per);
}

/** A note tapped on the neck: its next occurrence in the exercise after the current note, else the first (-1: none). */
export function tapTarget(sequence: PathStep[], string: number, fret: number, stepIdx: number | null): number {
  const at = (k: number) => sequence[k]?.loc?.string === string && sequence[k]?.loc?.fret === fret;
  for (let k = (stepIdx ?? -1) + 1; k < sequence.length; k++) if (at(k)) return k;
  return sequence.findIndex((_, k) => at(k));
}

/** The position arrows follow the neck, from the nut to the body (the 2/2, an octave up, come after Pos. 5). */
export function positionSteps(boxes: BoxWindow[], hasSecond: boolean[]): { p: number; v: number; at: number }[] {
  const out: { p: number; v: number; at: number }[] = [];
  boxes.forEach((b, i) => {
    out.push({ p: i, v: 0, at: boxVariant(b, 0).min });
    if (hasSecond[i]) out.push({ p: i, v: 1, at: boxVariant(b, 1).min });
  });
  return out.sort((a, b) => a.at - b.at || a.p - b.p);
}

/** Speed trainer: the tempo of pass `k` (k = 1 after the first), or null once the previous pass reached the ceiling. */
export function nextPassTempo(bpm: number, k: number, step: number, max: number): number | null {
  const prev = Math.min(max, bpm + (k - 1) * step);
  if (prev >= max) return null;
  return Math.min(max, bpm + k * step);
}
