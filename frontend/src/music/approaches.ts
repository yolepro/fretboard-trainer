/**
 * Explorer › Chromatismes (FS-95): notes foreign to the chord that lead, half step by half step, to one of its notes —
 * the target. Three views: approaching a chord tone, the bebop scale (one passing note added), a II–V–I.
 * An approach is a list of distances to the target: the enclosures (FS-94) are written the same way ([1, -1]…).
 */
import { SEVENTHS, semiOf, toneLabel, tonesOf, type Tone, type ToneChord } from "./chordTones";
import { spellFormula, type Spelled } from "./score";
import { CHORDS, SCALES, TUNING, pcOf } from "./theory";

export type Approach = { id: string; name: string; offsets: number[] };
export const APPROACHES: Approach[] = [
  { id: "below", name: "Par-dessous", offsets: [-1] },
  { id: "above", name: "Par-dessus", offsets: [1] },
  { id: "below2", name: "Double, par-dessous", offsets: [-2, -1] },
  { id: "above2", name: "Double, par-dessus", offsets: [2, 1] },
];

/** The three chords of the II–V–I, with the scale each one is played with. */
export const CHROMA_CHORDS: ToneChord[] = ["maj7", "dom7", "m7"].map((id) => SEVENTHS.find((c) => c.id === id)!);
const SCALE_OF: Record<string, string> = { maj7: "major", dom7: "mixolydian", m7: "dorian" };
/** The note added to the scale (half steps above the tonic): 8 notes, so the chord falls on the beats. */
export const ADDED: Record<string, number> = { maj7: 8, dom7: 11, m7: 11 };
const formulaOf = (c: ToneChord) => CHORDS.find((x) => x.id === c.id)!;
const scaleOf = (c: ToneChord) => SCALES.find((x) => x.id === SCALE_OF[c.id])!;

export type Cell = { string: number; fret: number };
/** `role`: the target, a note leading to it, or a chord / scale note around. `tone`: its degree when it is in the chord. */
export type ChromaNote = Cell & { midi: number; role: "target" | "approach" | "lead"; tone?: Tone; label: string; sp: Spelled };

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const wrap = (x: number) => ((((x + 6) % 12) + 12) % 12) - 6; // −6…5
const accOf = (pc: number, letter: number) => wrap(pc - NATURAL[letter]);

/** « ♯2 », « ♭6 »: a note read from the tonic, as it is written. */
export function degreeLabel(rootPc: number, root: Spelled, midi: number, sp: Spelled): string {
  const n = (sp.letter - root.letter + 7) % 7;
  const off = wrap(midi - rootPc - NATURAL[n]);
  return `${(off < 0 ? "♭" : "♯").repeat(Math.abs(off))}${n + 1}`;
}

/** A leading note is written on the next letter (D♯ → E, A♭ → G), except when that reads badly (B → B♭, F → F♯). */
function spellNear(midi: number, side: number, target: Spelled): Spelled {
  const pc = pcOf(midi);
  const next = side < 0 ? 6 : 1;
  const ways = [next, 0, 7 - next].map((d) => (target.letter + d) % 7).map((letter) => ({ letter, acc: accOf(pc, letter) }));
  const plain = ({ letter, acc }: Spelled) => Math.abs(acc) <= 1 && !(acc === 1 && (letter === 2 || letter === 6)) && !(acc === -1 && (letter === 0 || letter === 3));
  return ways.find(plain) ?? ways[0];
}

type Pref = "sharp" | "flat";
const cellsIn = (midi: number, min: number, max: number): Cell[] =>
  TUNING.map((open, string) => ({ string, fret: midi - open })).filter((c) => c.fret >= Math.max(1, min) && c.fret <= max);

/** A note of the chord. */
function chordNote(rootPc: number, chord: ToneChord, midi: number, cell: Cell, role: ChromaNote["role"], pref: Pref): ChromaNote {
  const tone = tonesOf(chord).find((d) => pcOf(rootPc + semiOf(chord, d)) === pcOf(midi))!;
  return { ...cell, midi, role, tone, label: toneLabel(tone, chord), sp: spellFormula(rootPc, formulaOf(chord), pref).get(pcOf(midi))! };
}
function leading(rootPc: number, chord: ToneChord, target: ChromaNote, off: number, cell: Cell, pref: Pref): ChromaNote {
  const sp = spellNear(target.midi + off, off, target.sp);
  const root = spellFormula(rootPc, formulaOf(chord), pref).get(pcOf(rootPc))!;
  return { ...cell, midi: target.midi + off, role: "approach", label: degreeLabel(rootPc, root, target.midi + off, sp), sp };
}

// ---------- 1. Approaching a chord tone ----------
/** Where the target can be, from the nut to the body: two frets free on each side, two strings under it for the notes before. */
export function approachPlaces(rootPc: number, chord: ToneChord, tone: Tone, fretCount: number): Cell[] {
  const pc = pcOf(rootPc + semiOf(chord, tone));
  const out: Cell[] = [];
  for (let string = 0; string <= 3; string++) for (let fret = 3; fret <= fretCount - 3; fret++) if (pcOf(TUNING[string] + fret) === pc) out.push({ string, fret });
  return out.sort((a, b) => a.fret - b.fret || b.string - a.string);
}

/**
 * The phrase, in eighth notes: chord tones, the approach, the target — on beat 2, or half a beat late with `late`
 * (then the foreign note is the one on the beat).
 */
export function approachPhrase(rootPc: number, chord: ToneChord, tone: Tone, approach: Approach, late: boolean, at: Cell, pref: Pref): ChromaNote[] {
  const midi = TUNING[at.string] + at.fret;
  const target = chordNote(rootPc, chord, midi, at, "target", pref);
  const chordPcs = tonesOf(chord).map((d) => pcOf(rootPc + semiOf(chord, d)));
  const leads: ChromaNote[] = [];
  // At least a minor third under the target: clear of the leading notes.
  for (let m = midi - 3; leads.length < (late ? 3 : 2) - approach.offsets.length; m--) {
    if (!chordPcs.includes(pcOf(m))) continue;
    const cell = cellsIn(m, 1, 99).sort((a, b) => Math.abs(a.fret - at.fret) - Math.abs(b.fret - at.fret))[0];
    leads.unshift(chordNote(rootPc, chord, m, cell, "lead", pref));
  }
  return [...leads, ...approach.offsets.map((o) => leading(rootPc, chord, target, o, { string: at.string, fret: at.fret + o }, pref)), target];
}

/** The last leading note belongs to the chord's scale: the effect is softer. */
export const softApproach = (rootPc: number, chord: ToneChord, midi: number) => scaleOf(chord).intervals.some((i) => pcOf(rootPc + i.semi) === pcOf(midi));

// ---------- 2. The bebop scale ----------
/** The cells of a line in a zone of 5 frets, staying on the same string as long as possible; null when a note is out. */
function inZone(midis: number[], min: number, fretCount: number): Cell[] | null {
  if (min < 1 || min + 4 > fretCount) return null;
  const out: Cell[] = [];
  for (const m of midis) {
    const cells = cellsIn(m, min, min + 4);
    if (!cells.length) return null;
    out.push(cells.find((c) => c.string === out[out.length - 1]?.string) ?? cells[0]);
  }
  return out;
}

const bebopSemis = (chord: ToneChord, added: boolean) =>
  [...new Set([...scaleOf(chord).intervals.map((i) => i.semi), ...(added ? [ADDED[chord.id]] : [])])].sort((a, b) => b - a);
const bebopMidis = (top: number, chord: ToneChord, added: boolean) => [top, ...bebopSemis(chord, added).map((s) => top - 12 + s)];

/** The tonic at the top of the line, the ring finger on it. */
export function bebopPlaces(rootPc: number, chord: ToneChord, fretCount: number): Cell[] {
  const out: Cell[] = [];
  for (let string = 0; string <= 3; string++)
    for (let fret = 4; fret < fretCount; fret++) {
      const midi = TUNING[string] + fret;
      if (pcOf(midi) === rootPc && inZone(bebopMidis(midi, chord, true), fret - 3, fretCount)) out.push({ string, fret });
    }
  return out.sort((a, b) => a.fret - b.fret || b.string - a.string);
}

/** Down an octave, from tonic to tonic, in eighth notes. `added`: with the passing note. */
export function bebopLine(rootPc: number, chord: ToneChord, added: boolean, at: Cell, pref: Pref): ChromaNote[] {
  const midis = bebopMidis(TUNING[at.string] + at.fret, chord, added);
  const cells = inZone(midis, at.fret - 3, 99)!;
  const spelled = spellFormula(rootPc, scaleOf(chord), pref);
  const root = spelled.get(pcOf(rootPc))!;
  const extra = pcOf(rootPc + ADDED[chord.id]);
  return midis.map((midi, i) => {
    const pc = pcOf(midi);
    const tone = tonesOf(chord).find((d) => pcOf(rootPc + semiOf(chord, d)) === pc);
    const passing = added && pc === extra;
    // The passing note: ♯5 from the fifth, 7 from the seventh — the letter of the scale note a half step under it.
    const under = spelled.get(pcOf(pc - 1));
    const sp = passing ? { letter: under!.letter, acc: accOf(pc, under!.letter) } : spelled.get(pc)!;
    return { ...cells[i], midi, role: passing ? "approach" : tone ? "target" : "lead", tone: passing ? undefined : tone, label: degreeLabel(rootPc, root, midi, sp), sp };
  });
}

// ---------- 3. In music: II–V–I ----------
export type ChromaBar = { rootPc: number; symbol: string; chord: ToneChord; notes: ChromaNote[] };
const II_V_I = [{ up: 2, id: "m7" }, { up: 7, id: "dom7" }, { up: 0, id: "maj7" }];
/** Half steps above the third of the II chord: the third, the fifth and the seventh of each chord, each a step from the last. */
const LINE = [[0, 4, 7], [6, 9, 12], [11]];

/** The third of the II chord, middle or index finger on it, where the whole line fits under the hand. */
export function twoFivePlaces(rootPc: number, fretCount: number): (Cell & { min: number })[] {
  const out: (Cell & { min: number })[] = [];
  const range = Array.from({ length: 14 }, (_, i) => i); // every note of every version
  for (let string = 2; string <= 5; string++)
    for (let fret = 1; fret <= fretCount; fret++) {
      const midi = TUNING[string] + fret;
      if (pcOf(midi) !== pcOf(rootPc + 5)) continue;
      const min = [fret - 1, fret].find((m) => inZone(range.map((s) => midi + s), m, fretCount));
      if (min !== undefined) out.push({ string, fret, min });
    }
  return out.sort((a, b) => a.fret - b.fret || b.string - a.string);
}

/** Quarter notes: the third on beat 1, chord tones, then the approach of the next third (`null`: chord tones only). */
export function twoFiveOne(rootPc: number, approach: Approach | null, at: Cell & { min: number }, pref: Pref): ChromaBar[] {
  const base = TUNING[at.string] + at.fret;
  const cell = (midi: number) => {
    const found = cellsIn(midi, at.min, at.min + 4);
    return found.find((c) => c.string === at.string) ?? found[0];
  };
  const bars = II_V_I.map(({ up, id }, b) => {
    const chord = SEVENTHS.find((c) => c.id === id)!;
    const root = pcOf(rootPc + up);
    return { rootPc: root, symbol: chord.symbol, chord, tones: LINE[b].map((s, i) => chordNote(root, chord, base + s, cell(base + s), i ? "lead" : "target", pref)) };
  });
  return bars.map(({ tones, ...bar }, b) => {
    const next = bars[b + 1]?.tones[0];
    if (!next) return { ...bar, notes: tones };
    if (!approach) return { ...bar, notes: [...tones, tones[1]] };
    const steps = approach.offsets.map((o) => leading(bar.rootPc, bar.chord, next, o, cell(next.midi + o), pref));
    const [third, fifth, seventh] = tones;
    // Never the same note twice in a row.
    const kept = steps.length === 2 ? [third, fifth.midi === steps[0].midi ? seventh : fifth] : seventh.midi === steps[0].midi ? [third, seventh, fifth] : tones;
    return { ...bar, notes: [...kept, ...steps] };
  });
}
