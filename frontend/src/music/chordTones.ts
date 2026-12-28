/**
 * Explorer › Accords à 3 sons (FS-6) and à 4 sons (FS-7): a chord as a recipe of degrees. Touching a degree changes that
 * note only, by one fret, and the chord takes another name; the notes in another order are the same chord (an inversion).
 */
import { TUNING } from "./theory";

export type Tone = 1 | 3 | 5 | 7;
/** A chord type: half steps of each degree above the tonic (no 7: a triad). `symbol`: what follows the root; `id`: its CHORDS formula. */
export type ToneChord = { id: string; symbol: string; name: string; semis: { 1: number; 3: number; 5: number; 7?: number } };

export const TRIADS: ToneChord[] = [
  { id: "maj", symbol: "", name: "Majeur", semis: { 1: 0, 3: 4, 5: 7 } },
  { id: "min", symbol: "m", name: "Mineur", semis: { 1: 0, 3: 3, 5: 7 } },
  { id: "dim", symbol: "dim", name: "Diminué", semis: { 1: 0, 3: 3, 5: 6 } },
  { id: "aug", symbol: "aug", name: "Augmenté", semis: { 1: 0, 3: 4, 5: 8 } },
];
export const SEVENTHS: ToneChord[] = [
  { id: "maj7", symbol: "maj7", name: "Majeur 7", semis: { 1: 0, 3: 4, 5: 7, 7: 11 } },
  { id: "dom7", symbol: "7", name: "Septième", semis: { 1: 0, 3: 4, 5: 7, 7: 10 } },
  { id: "m7", symbol: "m7", name: "Mineur 7", semis: { 1: 0, 3: 3, 5: 7, 7: 10 } },
  { id: "mM7", symbol: "m∆7", name: "Mineur, 7e majeure", semis: { 1: 0, 3: 3, 5: 7, 7: 11 } },
  { id: "m7b5", symbol: "m7b5", name: "Demi-diminué", semis: { 1: 0, 3: 3, 5: 6, 7: 10 } },
  { id: "dim7", symbol: "dim7", name: "Diminué 7", semis: { 1: 0, 3: 3, 5: 6, 7: 9 } },
];
const NATURAL: Record<Tone, number> = { 1: 0, 3: 4, 5: 7, 7: 11 };
export const tonesOf = (c: ToneChord): Tone[] => (c.semis[7] === undefined ? [1, 3, 5] : [1, 3, 5, 7]);
export const semiOf = (c: ToneChord, d: Tone) => c.semis[d] ?? NATURAL[d];

/** « ♭3 », « 5 », « ♯5 », « ♭♭7 ». */
export const toneLabel = (d: Tone, c: ToneChord) => {
  const off = semiOf(c, d) - NATURAL[d];
  return `${(off < 0 ? "♭" : "♯").repeat(Math.abs(off))}${d}`;
};

/**
 * A group of strings, low to high (0 = high e), and how the chord is laid on it. `close`: the notes in a row. A drop takes
 * a close chord and lowers its 2nd (or 3rd) voice from the top by an octave: the shape becomes playable.
 */
export type StringSet = { id: string; kind: "close" | "drop2" | "drop3"; strings: number[] };
export const TRIAD_SETS: StringSet[] = [[2, 1, 0], [3, 2, 1], [4, 3, 2], [5, 4, 3]].map((strings, i) => ({ id: `close-${i}`, kind: "close", strings }));
export const SEVENTH_SETS: StringSet[] = [
  ...[[3, 2, 1, 0], [4, 3, 2, 1], [5, 4, 3, 2]].map((strings, i): StringSet => ({ id: `2-${i}`, kind: "drop2", strings })),
  ...[[4, 2, 1, 0], [5, 3, 2, 1]].map((strings, i): StringSet => ({ id: `3-${i}`, kind: "drop3", strings })), // a string is skipped above the bass
];

export type ToneNote = { string: number; fret: number; midi: number; tone: Tone };
/** A shape at one place of the neck: its notes low to high, `bass` the degree at the bottom, `zone` the frets the types
 * use there (the neck stays still when a degree is touched). */
export type TonePlace = { bass: Tone; notes: ToneNote[]; zone: { min: number; max: number } };

/** The degrees from low to high, one order per inversion. */
function ordersOf(tones: Tone[], kind: StringSet["kind"]): Tone[][] {
  return tones.map((_, k) => {
    const close = [...tones.slice(k), ...tones.slice(0, k)];
    if (kind === "close") return close;
    const at = close.length - (kind === "drop2" ? 2 : 3);
    return [close[at], ...close.filter((_, i) => i !== at)];
  });
}

/**
 * The shapes of a chord on a group of strings, from the nut to the body. A place is kept only where every type of the
 * `family` fits, without open string: whatever the degree touched, the shape stays there and only one finger moves.
 */
export function chordPlaces(rootPc: number, chord: ToneChord, family: ToneChord[], set: StringSet, fretCount: number): TonePlace[] {
  const { strings, kind } = set;
  const out: (TonePlace & { low: number })[] = [];
  for (const order of ordersOf(tonesOf(family[0]), kind)) {
    // How many octaves up each voice is: every voice just above the one before.
    const octaves: number[] = [];
    order.forEach((d, i) => {
      let o = i ? octaves[i - 1] : 0;
      if (i && 12 * o + NATURAL[d] <= 12 * octaves[i - 1] + NATURAL[order[i - 1]]) o++;
      octaves.push(o);
    });
    for (let root = rootPc + 12; root < 100; root += 12) {
      const fretsOf = (c: ToneChord) => order.map((d, i) => root + 12 * octaves[i] + semiOf(c, d) - TUNING[strings[i]]);
      const all = family.flatMap(fretsOf);
      const zone = { min: Math.min(...all), max: Math.max(...all) };
      if (zone.min < 1 || zone.max > fretCount) continue;
      out.push({ bass: order[0], zone, low: root + NATURAL[order[0]], notes: fretsOf(chord).map((fret, i) => ({ string: strings[i], fret, midi: TUNING[strings[i]] + fret, tone: order[i] })) });
    }
  }
  return out.sort((a, b) => a.low - b.low).map(({ bass, zone, notes }) => ({ bass, zone, notes }));
}

/** The chord reached by changing this degree alone (round), or null: the tonic, or another degree to put back first. */
export function changeDegree(list: ToneChord[], from: ToneChord, d: Tone): ToneChord | null {
  const same = list.filter((c) => tonesOf(c).every((t) => t === d || semiOf(c, t) === semiOf(from, t))).sort((a, b) => semiOf(b, d) - semiOf(a, d));
  return same.length > 1 ? same[(same.indexOf(from) + 1) % same.length] : null;
}

/** The degrees that differ between two chords of a family. */
export const changedTones = (from: ToneChord, to: ToneChord): Tone[] => tonesOf(from).filter((d) => semiOf(from, d) !== semiOf(to, d));

/** Another key or other strings: the same inversion, as close as possible to where the hand was. */
export function nearestPlace(list: TonePlace[], from: TonePlace): number {
  const at = (p: TonePlace) => p.notes.reduce((s, n) => s + n.fret, 0) / p.notes.length;
  const off = (q: TonePlace) => (q.bass === from.bass ? 0 : 100) + Math.abs(at(q) - at(from));
  let best = 0;
  list.forEach((p, i) => {
    if (off(p) < off(list[best])) best = i;
  });
  return best;
}
