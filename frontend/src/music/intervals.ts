/**
 * S'exercer › Intervalles (FS-11): one interval — a number of half steps, no key and no scale — and its shapes on the neck.
 * Across the strings: the hand stays at one fret, the interval is played on every set of strings. Along the strings: the
 * same two strings, one fret further each time. A pair always starts on its lower note; the way down is the exact mirror.
 */
import { INTERVALS } from "@/src/ear/intervals";
import type { StringSet } from "@/src/music/exercises";
import { spellFormula, type Spelled } from "@/src/music/score";
import { TUNING, pcOf, type Formula, type PathStep } from "@/src/music/theory";

export type Pair = PathStep[];

/** Up to the fifth on two neighbouring strings; from the sixth on, a string is skipped: the hand never opens wider than 4 frets. */
export function intervalSets(semi: number): StringSet[] {
  const step = semi <= 7 ? 1 : 2;
  const sets: StringSet[] = [];
  for (let low = TUNING.length - 1; low - step >= 0; low--) sets.push({ low, strings: [low, low - step] });
  return sets;
}

/** Where the upper note is, in frets from the lower one (−1: one fret back). */
const fretGap = (semi: number, [low, high]: number[]) => semi - (TUNING[high] - TUNING[low]);

const pair = (semi: number, strings: number[], fret: number): Pair => {
  const [low, high] = strings;
  const midi = TUNING[low] + fret;
  return [
    { midi, loc: { string: low, fret } },
    { midi: midi + semi, loc: { string: high, fret: fret + fretGap(semi, strings) } },
  ];
};

const thereAndBack = (up: Pair[]): Pair[] => [...up, ...[...up].reverse().map((p) => [...p].reverse())];

/** The frets the hand can start from: on every set of strings both notes are fretted and on the neck. */
export function startFrets(semi: number, fretCount: number): number[] {
  const gaps = intervalSets(semi).map((s) => fretGap(semi, s.strings));
  return Array.from({ length: fretCount }, (_, i) => i + 1).filter((f) => gaps.every((g) => f + g >= 1 && f + g <= fretCount));
}

export const acrossStrings = (semi: number, fret: number): Pair[] => thereAndBack(intervalSets(semi).map((s) => pair(semi, s.strings, fret)));

export function alongStrings(semi: number, strings: number[], fretCount: number, wholeNeck: boolean): Pair[] {
  const gap = fretGap(semi, strings);
  const last = wholeNeck ? fretCount : 12;
  const up: Pair[] = [];
  for (let f = Math.max(1, 1 - gap); Math.max(f, f + gap) <= last; f++) up.push(pair(semi, strings, f));
  return thereAndBack(up);
}

/** Each note written as the interval reads (a major third above F♯ is A♯, not B♭), for the score and the neck. */
export function intervalSpelling(pairs: Pair[], semi: number, pref: "sharp" | "flat"): Spelled[] {
  const label = INTERVALS.find((i) => i.semi === semi)!.label;
  const num = parseInt(label.replace(/\D/g, ""), 10);
  const formula: Formula = { id: "interval", name: "", symbol: "", group: "", intervals: [{ semi: 0, num: 1, label: "1" }, { semi, num, label }] };
  return pairs.flatMap((p) => {
    const spelled = spellFormula(pcOf(Math.min(...p.map((n) => n.midi))), formula, pref);
    return p.map((n) => spelled.get(pcOf(n.midi))!);
  });
}

/** The pair on the neck (the first one before playing) and the one to come (the first again: a loop). */
export function pairAt(pairs: Pair[], step: number | null): { now: Pair; next: Pair } {
  const i = Math.floor((step ?? 0) / 2);
  return { now: pairs[i] ?? pairs[0], next: pairs[(i + 1) % pairs.length] };
}
