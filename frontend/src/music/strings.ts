/**
 * Explorer › Gammes corde par corde (FS-104): a scale on one string, or on two neighbouring ones, along the whole
 * neck — the horizontal view (one fret = a half step), beside the positions of theory.ts.
 */
import type { Extent } from "@/src/music/exercises";
import { TUNING, cellKey, pcOf, type BoxWindow, type Formula, type PathStep } from "@/src/music/theory";

export type StringCount = 1 | 2;
/** The strings shown, the low one first (5 = low E, 0 = high e), from the lowest to the highest. */
export const STRING_SETS: Record<StringCount, number[][]> = {
  1: [[5], [4], [3], [2], [1], [0]],
  2: [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]],
};

/**
 * What « Écouter » plays: from the lowest tonic of the (low) string up to its octave, or two octaves up; « all »: from
 * the lowest note of the low string to the highest of the high one (FS-108). On two strings each octave is shared as the
 * hand finds it: up to the 4th on the low string, from the 5th on the high one (under the first tonic: the low string alone) — or on the other string where that place
 * is off the neck. When neither string has the note, the scale stops: the end of the neck.
 */
export function stringPath(rootPc: number, formula: Formula, strings: number[], fretCount: number, extent: Extent = "octave"): PathStep[] {
  const low = strings[0];
  const high = strings[strings.length - 1];
  const tonic = TUNING[low] + pcOf(rootPc - TUNING[low]);
  const degrees = [...formula.intervals].sort((a, b) => a.semi - b.semi);
  const last = extent === "octave" ? 12 : extent === "two" ? 24 : Infinity;
  const onNeck = (midi: number, string: number) => midi >= TUNING[string] && midi - TUNING[string] <= fretCount;
  const out: PathStep[] = [];
  for (let octave = extent === "all" ? -1 : 0; ; octave++) {
    for (const { semi, num } of degrees) {
      const up = octave * 12 + semi;
      if (up > last) return out;
      const midi = tonic + up;
      if (midi < TUNING[low]) continue; // under the open string
      const [first, other] = octave >= 0 && (num >= 5 || up === last) ? [high, low] : [low, high];
      const string = onNeck(midi, first) ? first : onNeck(midi, other) ? other : null;
      if (string === null) return out;
      out.push({ midi, loc: { string, fret: midi - TUNING[string] } });
    }
  }
}

/**
 * S'exercer › Gamme sur une corde (FS-14): the scale of one string by groups of three notes — a place of the hand, then it
 * slides. Fretted notes only (the open string has no place under the hand). Up to fret 12 — the group that starts there
 * is played whole — or as far as the neck allows; then the exact mirror on the way down.
 */
export function stringGroups(rootPc: number, formula: Formula, string: number, fretCount: number, extent: Extent): PathStep[][] {
  const pcs = new Set(formula.intervals.map((i) => pcOf(rootPc + i.semi)));
  const line: PathStep[] = [];
  for (let fret = 1; fret <= fretCount; fret++) if (pcs.has(pcOf(TUNING[string] + fret))) line.push({ midi: TUNING[string] + fret, loc: { string, fret } });
  const up: PathStep[][] = [];
  for (let i = 0; i + 3 <= line.length && (extent === "all" || line[i].loc!.fret <= 12); i += 3) up.push(line.slice(i, i + 3));
  return [...up, ...[...up].reverse().map((g) => [...g].reverse())];
}

/** The notes lit on the neck: every note of the scale on these strings (min–max: the notes played, brought into view). */
export function stringWindow(rootPc: number, formula: Formula, strings: number[], fretCount: number, extent: Extent = "octave"): BoxWindow {
  const pcs = new Set(formula.intervals.map((i) => pcOf(rootPc + i.semi)));
  const cells = new Set<string>();
  strings.forEach((s) => {
    for (let f = 0; f <= fretCount; f++) if (pcs.has(pcOf(TUNING[s] + f))) cells.add(cellKey(s, f));
  });
  const frets = stringPath(rootPc, formula, strings, fretCount, extent).map((st) => st.loc!.fret);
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
