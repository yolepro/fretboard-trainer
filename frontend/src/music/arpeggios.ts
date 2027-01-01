import { CHORDS, FRET_COUNT, TUNING, cellKey, pcOf, type BoxWindow, type Formula, type PathStep } from "@/src/music/theory";

/**
 * 4-note arpeggios (∆, 7, m7, Ø) as 5 movable shapes named Do, La, Sol, Fa, Ré, transcribed dot for dot from the
 * user's chart "Arpèges 4 sons". A shape is a list of [string, row, isRoot]: string 0 = high e … 5 = low E, row = fret
 * row of the diagram (only relative frets matter). The shapes are placed on the neck from the root, in any key.
 */
export type ArpTypeId = "maj7" | "dom7" | "m7" | "m7b5" | "dim7";

export const ARP_TYPES: { id: ArpTypeId; symbol: string }[] = [
  { id: "maj7", symbol: "∆" },
  { id: "dom7", symbol: "7" },
  { id: "m7", symbol: "m7" },
  { id: "m7b5", symbol: "Ø" },
  { id: "dim7", symbol: "°7" }, // every other note of the diminished scale (« Bertha »)
];

/** Shape names, in the order they follow each other up the neck (towards the body): Do, La, Sol, Fa, Ré, Do… */
export const ARP_SHAPES = ["Do", "La", "Sol", "Fa", "Ré"];

type Dot = [number, number, number];
/**
 * °7: its notes are all three frets apart, so one shape does for every position; only the place of the root in it
 * changes, and the four of them follow each other every three frets. Strings from the low E up.
 */
const DIM_SHAPE: [number, number][] = [[5, 0], [5, 3], [4, 1], [4, 4], [3, 2], [2, 0], [2, 3], [1, 2], [0, 0], [0, 3]];
const DIM7: Dot[][] = [0, 1, 2, 3].map((first) => DIM_SHAPE.map(([s, f], i) => [s, f, (first + i) % 4 ? 0 : 1]));
/** The shapes of an arpeggio; a °7 has no CAGED name: it says the degree it starts on. */
export const arpShapesOf = (type: ArpTypeId): { name?: string; start?: { num: number; label: string } }[] =>
  type === "dim7" ? DIM7.map((_, i) => ({ start: { num: [1, 3, 5, 7][i], label: ["1", "b3", "b5", "bb7"][i] } })) : ARP_SHAPES.map((name) => ({ name }));

const SHAPES: Record<ArpTypeId, Dot[][]> = {
  dim7: DIM7,
  maj7: [
    [[0, 2, 0], [1, 4, 0], [2, 3, 0], [2, 4, 1], [3, 1, 0], [3, 4, 0], [4, 1, 0], [4, 2, 1], [5, 2, 0]], // Do
    [[0, 3, 0], [0, 4, 1], [1, 1, 0], [1, 4, 0], [2, 0, 0], [2, 1, 1], [3, 1, 0], [4, 3, 0], [5, 3, 0], [5, 4, 1]], // La
    [[0, 1, 0], [0, 2, 1], [1, 2, 0], [2, 3, 0], [3, 3, 0], [3, 4, 1], [4, 1, 0], [4, 4, 0], [5, 1, 0], [5, 2, 1]], // Sol
    [[0, 4, 0], [1, 4, 0], [1, 5, 1], [2, 1, 0], [2, 4, 0], [3, 1, 0], [3, 2, 1], [4, 2, 0], [5, 4, 0]], // Fa
    [[0, 1, 0], [0, 4, 0], [1, 1, 0], [1, 2, 1], [2, 1, 0], [3, 3, 0], [4, 3, 0], [4, 4, 1], [5, 1, 0], [5, 4, 0]], // Re
  ],
  dom7: [
    [[0, 2, 0], [0, 5, 0], [1, 4, 0], [2, 2, 0], [2, 4, 1], [3, 1, 0], [3, 4, 0], [4, 2, 1], [5, 2, 0], [5, 5, 0]], // Do
    [[0, 2, 0], [0, 4, 1], [1, 1, 0], [1, 4, 0], [2, 1, 1], [3, 1, 0], [3, 4, 0], [4, 3, 0], [5, 2, 0], [5, 4, 1]], // La
    [[0, 2, 1], [1, 2, 0], [1, 5, 0], [2, 3, 0], [3, 2, 0], [3, 4, 1], [4, 1, 0], [4, 4, 0], [5, 0, 0], [5, 2, 1]], // Sol
    [[0, 4, 0], [1, 3, 0], [1, 5, 1], [2, 1, 0], [2, 4, 0], [3, 2, 1], [4, 2, 0], [4, 5, 0], [5, 4, 0]], // Fa
    [[0, 1, 0], [0, 4, 0], [1, 2, 1], [2, 1, 0], [2, 4, 0], [3, 3, 0], [4, 2, 0], [4, 4, 1], [5, 1, 0], [5, 4, 0]], // Re
  ],
  m7: [
    [[0, 2, 0], [0, 5, 0], [1, 3, 0], [2, 2, 0], [2, 4, 1], [3, 4, 0], [4, 2, 1], [4, 5, 0], [5, 2, 0], [5, 5, 0]], // Do
    [[0, 2, 0], [0, 4, 1], [1, 4, 0], [2, 1, 1], [2, 4, 0], [3, 1, 0], [3, 4, 0], [4, 2, 0], [5, 2, 0], [5, 4, 1]], // La
    [[0, 2, 1], [0, 5, 0], [1, 2, 0], [1, 5, 0], [2, 2, 0], [3, 2, 0], [3, 4, 1], [4, 4, 0], [5, 2, 1], [5, 5, 0]], // Sol
    [[0, 3, 0], [1, 3, 0], [1, 5, 1], [2, 4, 0], [3, 2, 1], [3, 5, 0], [4, 2, 0], [4, 5, 0], [5, 3, 0]], // Fa
    [[0, 4, 0], [1, 2, 1], [1, 5, 0], [2, 1, 0], [2, 4, 0], [3, 2, 0], [4, 2, 0], [4, 4, 1], [5, 4, 0]], // Re
  ],
  m7b5: [
    [[0, 5, 0], [1, 3, 0], [1, 6, 0], [2, 2, 0], [2, 4, 1], [3, 3, 0], [4, 2, 1], [4, 5, 0], [5, 5, 0]], // Do
    [[0, 2, 0], [0, 4, 1], [1, 3, 0], [2, 1, 1], [2, 4, 0], [3, 4, 0], [4, 2, 0], [4, 5, 0], [5, 2, 0], [5, 4, 1]], // La
    [[0, 2, 1], [0, 5, 0], [1, 5, 0], [2, 2, 0], [2, 5, 0], [3, 2, 0], [3, 4, 1], [4, 3, 0], [5, 2, 1], [5, 5, 0]], // Sol
    [[0, 3, 0], [0, 6, 0], [1, 3, 0], [1, 5, 1], [2, 3, 0], [3, 2, 1], [3, 5, 0], [4, 5, 0], [5, 3, 0], [5, 6, 0]], // Fa
    [[0, 3, 0], [1, 2, 1], [1, 5, 0], [2, 4, 0], [3, 2, 0], [3, 5, 0], [4, 2, 0], [4, 4, 1], [5, 3, 0]], // Re
  ],
};

export type ArpNote = PathStep & { loc: { string: number; fret: number }; root: boolean };

/** The chord formula behind an arpeggio type (degrees, colors, spelling of the score). */
export function arpFormula(type: ArpTypeId): Formula {
  return CHORDS.find((c) => c.id === type) ?? CHORDS[0];
}

/** Every place a shape fits on the neck for this root (lowest first); notes sorted from the lowest to the highest. */
function placements(type: ArpTypeId, shape: number, rootPc: number): ArpNote[][] {
  const dots = SHAPES[type][shape];
  const [s0, r0] = dots.find((d) => d[2] === 1)!;
  const out: ArpNote[][] = [];
  for (let off = -8; off <= FRET_COUNT; off++) {
    if (pcOf(TUNING[s0] + r0 + off) !== pcOf(rootPc)) continue;
    const notes = dots
      .map(([s, r, root]) => ({ midi: TUNING[s] + r + off, loc: { string: s, fret: r + off }, root: root === 1 }))
      .sort((a, b) => a.midi - b.midi || b.loc.string - a.loc.string);
    out.push(notes);
  }
  return out;
}

const onNeck = (notes: ArpNote[]) => notes.length > 0 && notes.every((n) => n.loc.fret >= 0 && n.loc.fret <= FRET_COUNT);

/** A shape in one position: its placements that fit entirely on the neck (usually one, sometimes two: 1/2, 2/2). */
export function arpShapePlacements(type: ArpTypeId, shape: number, rootPc: number): ArpNote[][] {
  return placements(type, shape, rootPc).filter(onNeck);
}

/** Enchaînement d'arpèges, Triade en octaves: `num`, the degree it starts on (1, 3, 5, 7), `label` as the chord writes it (b3, b7). */
export type ArpChain = { num: number; label: string; notes: ArpNote[] };

/**
 * The arpeggio across the neck (FS-82): two notes on every string, so as high as possible with few notes, whatever the
 * chord. One line per chord tone on the low E string that leaves room for the whole line, from the nut to the body.
 */
export function arpChains(type: ArpTypeId, rootPc: number, fretCount: number): ArpChain[] {
  const tones = new Map(arpFormula(type).intervals.map((i) => [pcOf(rootPc + i.semi), i]));
  const out: ArpChain[] = [];
  for (let fret = 0; fret <= fretCount; fret++) {
    const first = tones.get(pcOf(TUNING[5] + fret));
    if (!first) continue;
    const notes: ArpNote[] = [];
    let midi = TUNING[5] + fret;
    for (let k = 0; k < 12; k++, midi++) {
      while (!tones.has(pcOf(midi))) midi++;
      const string = 5 - Math.floor(k / 2);
      notes.push({ midi, loc: { string, fret: midi - TUNING[string] }, root: pcOf(midi) === pcOf(rootPc) });
    }
    if (notes.every((n) => n.loc.fret >= 0 && n.loc.fret <= fretCount)) out.push({ num: first.num, label: first.label, notes });
  }
  return out;
}

/** Up then back down, the exact mirror (the top note twice). With `startOnRoot`, the lowest notes under the first root are left out. */
export function arpUpDown(notes: ArpNote[], startOnRoot: boolean): PathStep[] {
  let up: ArpNote[] = notes;
  if (startOnRoot) {
    const r = up.findIndex((x) => x.root);
    if (r > 0) up = up.slice(r);
  }
  // Exact mirror of the way up (the top note is played twice).
  return [...up, ...[...up].reverse()];
}

/** What the fretboard lights up: the exact notes; fret columns tinted for a position, not for a route. */
export function arpWindow(notes: ArpNote[], noColumns: boolean): BoxWindow {
  const cells = new Set<string>();
  let min = Infinity;
  let max = -Infinity;
  notes.forEach((x) => {
    cells.add(cellKey(x.loc.string, x.loc.fret));
    min = Math.min(min, x.loc.fret);
    max = Math.max(max, x.loc.fret);
  });
  if (!cells.size) return { min: 0, max: 0, cells, noColumns: true };
  return { min, max, cells, noColumns };
}

/** Triade en octaves: the plain triads (the 7th chords are in Enchaînement d'arpèges). */
export type TriadId = "maj" | "min" | "dim";
export const TRIAD_TYPES: { id: TriadId; symbol: string }[] = [
  { id: "maj", symbol: "" },
  { id: "min", symbol: "m" },
  { id: "dim", symbol: "dim" },
];
export const triadFormula = (id: TriadId): Formula => CHORDS.find((c) => c.id === id)!;

/**
 * "Triade en octaves": the triad on two strings, repeated on Mi-La, Ré-Sol, then Si-Mi, an octave higher each time (the
 * same shape, as the three pairs are all tuned a fourth apart). It starts on the root, the third or the fifth: one line
 * per chord tone on the low E string that leaves room for the 3 octaves, from the nut to the body. Two notes share a
 * string, never the fifth and the root (5 or 6 frets apart): 1 | 3 5, 3 5 | 1, 5 | 1 3.
 */
export function triadChains(type: TriadId, rootPc: number, fretCount: number): ArpChain[] {
  const tones = triadFormula(type).intervals;
  const out: ArpChain[] = [];
  for (let fret = 0; fret <= fretCount; fret++) {
    const start = tones.findIndex((t) => pcOf(rootPc + t.semi) === pcOf(TUNING[5] + fret));
    if (start < 0) continue;
    const notes: ArpNote[] = [];
    for (let k = 0; k < 9; k++) {
      const octave = Math.floor(k / 3);
      const tone = tones[(start + k) % 3];
      const midi = TUNING[5] + fret + 12 * octave + pcOf(tone.semi - tones[start].semi);
      const string = 5 - 2 * octave - (k % 3 < (tones[start].num === 3 ? 2 : 1) ? 0 : 1);
      notes.push({ midi, loc: { string, fret: midi - TUNING[string] }, root: tone.num === 1 });
    }
    if (notes.every((n) => n.loc.fret >= 0 && n.loc.fret <= fretCount)) out.push({ num: tones[start].num, label: tones[start].label, notes });
  }
  return out;
}
