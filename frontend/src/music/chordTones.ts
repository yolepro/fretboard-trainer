/**
 * Explorer › Accords à 3 sons (FS-6): a chord as a recipe of degrees. Touching a degree changes that note only, by one
 * fret, and the chord takes another name; the notes in another order are the same chord (an inversion).
 */
import { TUNING, pcOf } from "./theory";

export type Tone = 1 | 3 | 5;
/** A chord type: half steps of each degree above the tonic. `symbol`: what follows the root; `id`: its CHORDS formula. */
export type ToneChord = { id: string; symbol: string; name: string; semis: Record<Tone, number> };

export const TRIADS: ToneChord[] = [
  { id: "maj", symbol: "", name: "Majeur", semis: { 1: 0, 3: 4, 5: 7 } },
  { id: "min", symbol: "m", name: "Mineur", semis: { 1: 0, 3: 3, 5: 7 } },
  { id: "dim", symbol: "dim", name: "Diminué", semis: { 1: 0, 3: 3, 5: 6 } },
  { id: "aug", symbol: "aug", name: "Augmenté", semis: { 1: 0, 3: 4, 5: 8 } },
];
const NATURAL = TRIADS[0].semis;
export const TONES: Tone[] = [1, 3, 5];

/** Three neighbouring strings, low to high (0 = high e): from the high ones, where they are the most played. */
export const STRING_TRIOS = [[2, 1, 0], [3, 2, 1], [4, 3, 2], [5, 4, 3]];

/** « ♭3 », « 5 », « ♯5 ». */
export const toneLabel = (d: Tone, c: ToneChord) => `${c.semis[d] < NATURAL[d] ? "♭" : c.semis[d] > NATURAL[d] ? "♯" : ""}${d}`;

export type ToneNote = { string: number; fret: number; midi: number; tone: Tone };
/** A shape at one place of the neck: its notes low to high, `bass` the degree at the bottom, `zone` the frets the four
 * types use there (the neck stays still when a degree is touched). */
export type TonePlace = { bass: Tone; notes: ToneNote[]; zone: { min: number; max: number } };

const ORDERS: Tone[][] = [[1, 3, 5], [3, 5, 1], [5, 1, 3]];

/**
 * The shapes of a triad on three strings, from the nut to the body. A place is kept only where the four types fit,
 * without open string: whatever the degree touched, the shape stays there and only one finger moves.
 */
export function triadPlaces(rootPc: number, chord: ToneChord, trio: number, fretCount: number): TonePlace[] {
  const strings = STRING_TRIOS[trio];
  const out: TonePlace[] = [];
  for (const order of ORDERS)
    for (let root = rootPc + 24; root < 100; root += 12) {
      // The degrees below the tonic of this shape are an octave lower (3 5 | 1).
      const fretOf = (c: ToneChord) => order.map((d, i) => root + c.semis[d] - (i < order.indexOf(1) ? 12 : 0) - TUNING[strings[i]]);
      if (!TRIADS.every((c) => fretOf(c).every((f) => f >= 1 && f <= fretCount))) continue;
      const all = TRIADS.flatMap(fretOf);
      out.push({ bass: order[0], zone: { min: Math.min(...all), max: Math.max(...all) }, notes: fretOf(chord).map((fret, i) => ({ string: strings[i], fret, midi: TUNING[strings[i]] + fret, tone: order[i] })) });
    }
  const natural = (p: TonePlace) => p.notes[0].midi - chord.semis[p.bass] + NATURAL[p.bass]; // the same order for the four types
  return out.sort((a, b) => natural(a) - natural(b));
}

/** The chord reached by changing this degree alone (round), or null: the tonic, or another degree to put back first. */
export function changeDegree(list: ToneChord[], from: ToneChord, d: Tone): ToneChord | null {
  const same = list.filter((c) => TONES.every((t) => t === d || c.semis[t] === from.semis[t])).sort((a, b) => b.semis[d] - a.semis[d]);
  return same.length > 1 ? same[(same.indexOf(from) + 1) % same.length] : null;
}

/** Another key or other strings: the same inversion, as close as possible to where the hand was. */
export function nearestPlace(list: TonePlace[], from: TonePlace): number {
  const at = (p: TonePlace) => p.notes.reduce((s, n) => s + n.fret, 0) / p.notes.length;
  let best = 0;
  list.forEach((p, i) => {
    const off = (q: TonePlace) => (q.bass === from.bass ? 0 : 100) + Math.abs(at(q) - at(from));
    if (off(p) < off(list[best])) best = i;
  });
  return best;
}
