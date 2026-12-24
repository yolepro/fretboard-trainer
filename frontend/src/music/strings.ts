/**
 * Explorer › Gammes corde par corde (FS-104): a scale on one string, or on two neighbouring ones, along the whole
 * neck — the horizontal view (one fret = a half step), beside the positions of theory.ts.
 */
import { TUNING, cellKey, pcOf, type BoxWindow, type Formula, type PathStep } from "@/src/music/theory";

export type StringCount = 1 | 2;
/** The strings shown, the low one first (5 = low E, 0 = high e), from the lowest to the highest. */
export const STRING_SETS: Record<StringCount, number[][]> = {
  1: [[5], [4], [3], [2], [1], [0]],
  2: [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]],
};

/**
 * What « Écouter » plays: from the lowest tonic of the (low) string up to its octave. On two strings the scale is
 * shared as the hand finds it: up to the 4th on the low string, from the 5th on the high one. On a single string the
 * octave may lie beyond the neck: the scale then stops at the last fret.
 */
export function stringPath(rootPc: number, formula: Formula, strings: number[], fretCount: number): PathStep[] {
  const low = strings[0];
  const high = strings[strings.length - 1];
  const tonic = TUNING[low] + pcOf(rootPc - TUNING[low]);
  const degrees = [...formula.intervals.map((i) => ({ semi: i.semi, num: i.num })), { semi: 12, num: 8 }].sort((a, b) => a.semi - b.semi);
  return degrees
    .map(({ semi, num }) => {
      const string = num <= 4 ? low : high;
      return { midi: tonic + semi, loc: { string, fret: tonic + semi - TUNING[string] } };
    })
    .filter((st) => st.loc.fret <= fretCount);
}

/** The notes lit on the neck: every note of the scale on these strings (min–max: the notes played, brought into view). */
export function stringWindow(rootPc: number, formula: Formula, strings: number[], fretCount: number): BoxWindow {
  const pcs = new Set(formula.intervals.map((i) => pcOf(rootPc + i.semi)));
  const cells = new Set<string>();
  strings.forEach((s) => {
    for (let f = 0; f <= fretCount; f++) if (pcs.has(pcOf(TUNING[s] + f))) cells.add(cellKey(s, f));
  });
  const frets = stringPath(rootPc, formula, strings, fretCount).map((st) => st.loc!.fret);
  return { min: Math.min(...frets), max: Math.max(...frets), cells, noColumns: true };
}

/**
 * Improviser › Cordes jouées (FS-103): the part of the neck brought into view, from the lowest tonic (`rootPc`) of the
 * low string and up its octave. The strings themselves are lit over their whole length: no note of them is faded.
 */
export function stringView(rootPc: number, strings: number[], fretCount: number): BoxWindow {
  const min = pcOf(rootPc - TUNING[strings[0]]);
  const cells = new Set(strings.flatMap((s) => Array.from({ length: fretCount + 1 }, (_, f) => cellKey(s, f))));
  return { min, max: Math.min(min + 12, fretCount), cells, noColumns: true };
}
