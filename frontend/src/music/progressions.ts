// Progressions (Explorer › Progressions d’accords, Improviser, Notes guides, Shell voicings, Défis): the chord progressions
// and cadences, the chords of a progression in a key, and how they are played on the neck. Edit PROGRESSION_GROUPS to add
// or rename one; an id is stored in the settings: never change it.
import { SCALES, TUNING, pcOf, scaleBoxes } from "@/src/music/theory";

/** Chord qualities: intervals from the root. */
export const QUALITIES: Record<string, number[]> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  "°": [0, 3, 6],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  "∆7": [0, 4, 7, 11],
  ø: [0, 3, 6, 10],
  "6": [0, 4, 7, 9], // the 6th in place of the 7th: tonic chords (C6, Gm6) — FS-93
  m6: [0, 3, 7, 9],
  "°7": [0, 3, 6, 9], // the diminished 7th (♭♭7): passing chords
};
const DEGREE_LABEL: Record<number, string> = { 0: "1", 3: "b3", 4: "3", 6: "b5", 7: "5", 10: "b7", 11: "7" };
const DEGREE_NUM: Record<number, number> = { 0: 1, 3: 3, 4: 3, 6: 5, 7: 5, 10: 7, 11: 7 };

/**
 * One chord of a cadence: semitones above the MAJOR tonic, triad quality, 4-note quality, roman numeral, and how long it
 * lasts in bars of the grid (1 if absent; ½: two chords in a bar — the blues of Impro, FS-86).
 */
export type Step = [number, string, string, string] | [number, string, string, string, number];
/**
 * A modal vamp (Impro): the mode to play and its pentatonic, per chord (`root`: semitones above the MAJOR tonic, as the
 * steps; `steps`: the scale's intervals). `tonic`, `name`: the mode of the whole vamp, for the key pill (« A éolien »);
 * `color`: its characteristic degree, the note to bring out. `parent`: the major key with the same notes, in semitones
 * above the tonic, when it is not the key itself (« Un mode, un accord »: C dorian has the notes of B♭ major).
 */
export type ModalScale = { name: string; root: number; steps: number[] };
export type Modal = { tonic: number; name: string; color: string; scales: ModalScale[]; pentas: ModalScale[]; parent?: number };
export type Progression = {
  id: string;
  name: string;
  roman: string;
  meta: string;
  minor?: boolean;
  jazz?: boolean;
  modal?: Modal;
  steps: Step[];
  sections?: [string, number][]; // a grid's sections: [name, first bar] (A, B…), shown at the head of their line
};

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const PENTA_MIN = [0, 3, 5, 7, 10];
const PENTA_MAJ = [0, 2, 4, 7, 9];
const sc = (name: string, root: number, steps: number[]): ModalScale => ({ name, root, steps });
/** One mode (and one pentatonic) over every chord of the vamp. */
const oneMode = (n: number, tonic: number, name: string, color: string, steps: number[], penta: ModalScale): Modal => ({
  tonic,
  name,
  color,
  scales: Array.from({ length: n }, () => sc(name, tonic, steps)),
  pentas: Array.from({ length: n }, () => penta),
});

/**
 * FS-87 — the words. A progression (« progression d’accords »): any chord sequence, written in degrees. A cadence: the
 * end of a phrase, 2 to 4 chords that bring it back to the tonic (or avoid it on purpose). A grid (« grille »): the whole
 * form of a tune, bar by bar. A vamp: two chords in a loop that set a mode.
 */
export type Family = "cadence" | "tonal" | "modal" | "grid";
export const FAMILIES: { id: Family; name: string; what: string }[] = [
  { id: "cadence", name: "Sur une cadence", what: "2 ou 3 accords : la tension et sa résolution." },
  { id: "tonal", name: "Progressions tonales", what: "Une tonalité, une suite d’accords en boucle." },
  { id: "modal", name: "Progressions modales", what: "Un ou deux accords qui installent un mode." },
  { id: "grid", name: "Grilles", what: "La forme entière d’un morceau." },
];
export type ProgressionGroup = { id: string; name: string; family: Family; items: Progression[] };

export const PROGRESSION_GROUPS: ProgressionGroup[] = [
  {
    id: "conclude",
    name: "Cadences qui concluent",
    family: "cadence",
    items: [
      { id: "perfect", name: "Cadence parfaite", roman: "V7 – I", meta: "La plus forte : le triton de V7 se résout sur la tonique", steps: [[7, "", "7", "V7"], [0, "", "∆7", "I"]] },
      { id: "plagal", name: "Cadence plagale", roman: "IV – I", meta: "« Amen » : la fin douce des hymnes", steps: [[5, "", "∆7", "IV"], [0, "", "∆7", "I"]] },
      { id: "plagalmin", name: "Cadence plagale mineure", roman: "iv – I", meta: "Le iv emprunté au mineur, avant le I majeur", steps: [[5, "m", "m7", "iv"], [0, "", "∆7", "I"]] },
      { id: "251", name: "II–V–I", roman: "ii – V – I", jazz: true, meta: "La cadence du jazz", steps: [[2, "m", "m7", "ii"], [7, "", "7", "V"], [0, "", "∆7", "I"]] },
      { id: "251min", name: "II–V–I mineur", roman: "iiø – V – i", jazz: true, meta: "Les standards en mineur", minor: true, steps: [[11, "°", "ø", "iiø"], [4, "", "7", "V"], [9, "m", "m7", "i"]] },
    ],
  },
  {
    id: "suspend",
    name: "Cadence suspendue",
    family: "cadence",
    items: [{ id: "half", name: "Demi-cadence", roman: "I – V", meta: "La phrase s’arrête sur V : elle reste ouverte", steps: [[0, "", "∆7", "I"], [7, "", "7", "V"]] }],
  },
  {
    id: "surprise",
    name: "Cadences qui surprennent",
    family: "cadence",
    items: [
      { id: "deceptive", name: "Cadence rompue", roman: "V7 – vi", meta: "Ou évitée : on attend I, vient vi", steps: [[7, "", "7", "V7"], [9, "m", "m7", "vi"]] },
      { id: "picardy", name: "Tierce picarde", roman: "i – iv – V7 – I", meta: "Un passage en mineur qui finit en majeur", minor: true, steps: [[9, "m", "m7", "i"], [2, "m", "m7", "iv"], [4, "", "7", "V7"], [9, "", "∆7", "I"]] },
      { id: "backdoor", name: "Cadence backdoor", roman: "iv – ♭VII7 – I", meta: "La résolution « par la porte de derrière » du jazz", jazz: true, steps: [[5, "m", "m7", "iv"], [10, "", "7", "♭VII7"], [0, "", "∆7", "I"]] },
    ],
  },
  {
    id: "manouche",
    name: "Jazz manouche",
    family: "cadence",
    items: [
      { id: "anatole", name: "Cadence Anatole", roman: "VI7 – II7 – V7 – I", meta: "Une chaîne de dominantes qui retombe sur la tonique", jazz: true, steps: [[9, "", "7", "VI7"], [2, "", "7", "II7"], [7, "", "7", "V7"], [0, "", "∆7", "I"]] },
      { id: "christophe", name: "Cadence Christophe", roman: "I – IV – iv – I", meta: "Le IV qui passe en mineur avant de revenir (All of Me, Django’s Tiger)", jazz: true, steps: [[0, "", "∆7", "I"], [5, "", "∆7", "IV"], [5, "m", "m7", "iv"], [0, "", "∆7", "I"]] },
    ],
  },
  {
    id: "pop",
    name: "Pop & rock",
    family: "tonal",
    items: [
      { id: "rock", name: "Les bases du rock", roman: "I – IV – V – I", meta: "Toutes les chansons à 3 accords", steps: [[0, "", "∆7", "I"], [5, "", "∆7", "IV"], [7, "", "7", "V"], [0, "", "∆7", "I"]] },
      { id: "pop4", name: "Pop 4 accords", roman: "I – V – vi – IV", meta: "Let It Be, la pop d’aujourd’hui", steps: [[0, "", "∆7", "I"], [7, "", "7", "V"], [9, "m", "m7", "vi"], [5, "", "∆7", "IV"]] },
      { id: "fifties", name: "Années 50", roman: "I – vi – IV – V", meta: "Doo-wop, Stand By Me", steps: [[0, "", "∆7", "I"], [9, "m", "m7", "vi"], [5, "", "∆7", "IV"], [7, "", "7", "V"]] },
      { id: "popmin", name: "Pop mineure", roman: "vi – IV – I – V", meta: "La même suite, vue depuis le vi", steps: [[9, "m", "m7", "vi"], [5, "", "∆7", "IV"], [0, "", "∆7", "I"], [7, "", "7", "V"]] },
    ],
  },
  {
    id: "jazz",
    name: "Jazz",
    family: "tonal",
    items: [
      { id: "turn", name: "Turnaround", roman: "I – vi – ii – V", jazz: true, meta: "La fin de grille qui relance le morceau", steps: [[0, "", "∆7", "I"], [9, "m", "m7", "vi"], [2, "m", "m7", "ii"], [7, "", "7", "V"]] },
      { id: "cycle", name: "Cycle des quintes", roman: "I – IV – vii – iii – vi – ii – V – I", jazz: true, meta: "Les 7 accords de la tonalité, de quinte en quinte · Autumn Leaves, Fly Me to the Moon", steps: [[0, "", "∆7", "I"], [5, "", "∆7", "IV"], [11, "°", "ø", "vii"], [4, "m", "m7", "iii"], [9, "m", "m7", "vi"], [2, "m", "m7", "ii"], [7, "", "7", "V"], [0, "", "∆7", "I"]] },
    ],
  },
  {
    id: "minor",
    name: "Mineur",
    family: "tonal",
    items: [
      { id: "andalusian", name: "Cadence andalouse", roman: "i – ♭VII – ♭VI – V", meta: "Flamenco, Hit the Road Jack", minor: true, steps: [[9, "m", "m7", "i"], [7, "", "7", "♭VII"], [5, "", "∆7", "♭VI"], [4, "", "7", "V"]] },
      { id: "natmin", name: "Mineur naturel", roman: "i – iv – v – i", meta: "Rock et folk en mineur", minor: true, steps: [[9, "m", "m7", "i"], [2, "m", "m7", "iv"], [4, "m", "m7", "v"], [9, "m", "m7", "i"]] },
    ],
  },
  {
    id: "modal",
    name: "Vamps modaux",
    family: "modal",
    items: [
      {
        id: "dorian-i-iii",
        name: "Modal dorien",
        roman: "i m7 – ♭iii m7",
        meta: "Am7 puis Cm7, 2 mesures chacun · dorien",
        minor: true,
        modal: { tonic: 9, name: "Dorien", color: "6", scales: [sc("Dorien", 9, DORIAN), sc("Dorien", 0, DORIAN)], pentas: [sc("Penta mineure", 9, PENTA_MIN), sc("Penta mineure", 0, PENTA_MIN)] },
        steps: [[9, "m", "m7", "i"], [0, "m", "m7", "♭iii"]],
      },
      {
        id: "sowhat",
        name: "So What (dorien)",
        roman: "i m7 – ♭ii m7",
        meta: "Am7 puis B♭m7 : le dorien monte d’un demi-ton · 4 mesures chacun",
        minor: true,
        modal: { tonic: 9, name: "Dorien", color: "6", scales: [sc("Dorien", 9, DORIAN), sc("Dorien", 10, DORIAN)], pentas: [sc("Penta mineure", 9, PENTA_MIN), sc("Penta mineure", 10, PENTA_MIN)] },
        steps: [[9, "m", "m7", "i"], [10, "m", "m7", "♭ii"]],
      },
      {
        id: "aeolian",
        name: "Éolien rock",
        roman: "i – ♭VI – ♭VII",
        meta: "Am – F – G : le mineur naturel, sa ♭6",
        minor: true,
        modal: oneMode(3, 9, "Éolien", "♭6", AEOLIAN, sc("Penta mineure", 9, PENTA_MIN)),
        steps: [[9, "m", "m7", "i"], [5, "", "∆7", "♭VI"], [7, "", "7", "♭VII"]],
      },
      {
        id: "mixolydian",
        name: "Mixolydien rock",
        roman: "I – ♭VII – IV",
        meta: "A – G – D en A : la ♭7 sur un accord majeur",
        modal: oneMode(3, 0, "Mixolydien", "♭7", MIXOLYDIAN, sc("Penta majeure", 0, PENTA_MAJ)),
        steps: [[0, "", "7", "I"], [10, "", "∆7", "♭VII"], [5, "", "∆7", "IV"]],
      },
      {
        id: "lydian",
        name: "Lydien",
        roman: "I∆7 – II7",
        meta: "C∆7 – D7 en C : la ♯4, le son ouvert",
        modal: oneMode(2, 0, "Lydien", "♯4", LYDIAN, sc("Penta majeure", 2, PENTA_MAJ)),
        steps: [[0, "", "∆7", "I"], [2, "", "7", "II"]],
      },
      {
        id: "phrygian",
        name: "Phrygien",
        roman: "i – ♭II",
        meta: "Am – B♭ : la ♭2, flamenco et métal",
        minor: true,
        modal: oneMode(2, 9, "Phrygien", "♭2", PHRYGIAN, sc("Penta mineure", 9, PENTA_MIN)),
        steps: [[9, "m", "m7", "i"], [10, "", "∆7", "♭II"]],
      },
    ],
  },
  {
    id: "blues",
    name: "Blues",
    family: "grid",
    items: [
      { id: "blues", name: "Blues 12 mesures", roman: "I7 – IV7 – V7", meta: "La grille de blues", steps: [[0, "7", "7", "I7"], [5, "7", "7", "IV7"], [0, "7", "7", "I7"], [7, "7", "7", "V7"], [5, "7", "7", "IV7"], [0, "7", "7", "I7"]] },
    ],
  },
];
export const ALL_PROGRESSIONS = PROGRESSION_GROUPS.flatMap((g) => g.items);
export const progressionById = (id: string) => ALL_PROGRESSIONS.find((c) => c.id === id) ?? ALL_PROGRESSIONS[0];

/** How a cadence is played: simple shapes (root in the bass), triads in a position, 4-note chords in a position. */
export type ChordStyle = "simple" | "triads" | "four";
export const CHORD_STYLES: { id: ChordStyle; name: string; meta: string }[] = [
  { id: "simple", name: "Accords simples", meta: "Fondamentale à la basse, sur la corde de Mi ou de La : la main se déplace d’un accord à l’autre." },
  { id: "triads", name: "Triades en position", meta: "Sans changer de position : chaque accord sur 3 cordes voisines, dans le renversement qui tombe sous la main." },
  { id: "four", name: "Accords à 4 sons en position", meta: "Sans changer de position : l’accord à 4 sons (∆7, m7, 7, ø) sur 4 cordes, les voix bougent le moins possible." },
];

export type Chord = { root: number; quality: string; roman: string; pcs: number[] };
export function progressionChords(c: Progression, keyPc: number, style: ChordStyle): Chord[] {
  return c.steps.map(([semi, tri, four, roman]) => {
    const root = pcOf(keyPc + semi);
    const quality = style === "four" ? four : tri;
    return { root, quality, roman, pcs: QUALITIES[quality].map((i) => pcOf(root + i)) };
  });
}
// The interval 9: the 6th of a 6 or m6 chord, the diminished 7th (♭♭7) of a °7.
export const chordLabel = (ch: Chord, pc: number) => {
  const i = pcOf(pc - ch.root);
  return i === 9 ? (ch.quality === "°7" ? "bb7" : "6") : (DEGREE_LABEL[i] ?? "?");
};
export const chordNum = (ch: Chord, pc: number) => {
  const i = pcOf(pc - ch.root);
  return i === 9 ? (ch.quality === "°7" ? 7 : 6) : (DEGREE_NUM[i] ?? 1);
};

/** A note on the neck: Fretboard strings (0 = high e). */
export type ChordNote = { string: number; fret: number; label: string };
export type ChordVoicing = { notes: ChordNote[]; muted: number[]; min: number; max: number };

const MAJOR = SCALES.find((s) => s.id === "major") ?? SCALES[0];
/** The cells (string:fret) of a scale position of the major key. */
export const positionCells = (keyPc: number, position: number) => {
  const box = scaleBoxes(keyPc, MAJOR, true)[position];
  return { cells: box.cells ?? new Set<string>(), min: box.min, max: box.max };
};

// Movable shapes, strings 6 → 1 (null = not played): E shape (root on string 6), A shape (root on string 5).
const SHAPES: Record<"E" | "A", Record<string, (number | null)[]>> = {
  E: { "": [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], "7": [0, 2, 0, 1, 0, 0] },
  A: { "": [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], "7": [null, 0, 2, 0, 2, 0], "°": [null, 0, 1, 2, 1, null] },
};

export function voicingOf(ch: Chord, style: ChordStyle, keyPc: number, position: number): ChordVoicing {
  if (style === "simple") {
    const rE = pcOf(ch.root - 4);
    const rA = pcOf(ch.root - 9);
    const useA = !SHAPES.E[ch.quality] || rA < rE;
    const shape = (useA ? SHAPES.A : SHAPES.E)[ch.quality] ?? SHAPES.A[""];
    const r = useA ? rA : rE;
    const notes: ChordNote[] = [];
    const muted: number[] = [];
    shape.forEach((o, i) => {
      const string = 5 - i; // shape index 0 = low E = Fretboard string 5
      if (o === null) return muted.push(string);
      const fret = o + r;
      notes.push({ string, fret, label: chordLabel(ch, TUNING[string] + fret) });
    });
    const frets = notes.map((n) => n.fret);
    return { notes, muted, min: Math.min(...frets), max: Math.max(...frets) };
  }
  const pos = positionCells(keyPc, position);
  const inPos: ChordNote[] = [];
  // Every fret of the position's span: chords can hold notes outside the key (V of a minor key, blues 7ths).
  for (let string = 0; string < 6; string++)
    for (let fret = pos.min; fret <= pos.max; fret++) {
      const pc = pcOf(TUNING[string] + fret);
      if (ch.pcs.includes(pc)) inPos.push({ string, fret, label: chordLabel(ch, pc) });
    }
  // (« four » goes through progressionVoicings: a chord of 4 notes on 4 strings, chosen with its neighbours.)
  if (style === "four") return { notes: inPos, muted: [], min: pos.min, max: pos.max };
  // Triads: the closest voicing on 3 neighbouring strings of the position (high strings first).
  for (const set of [[2, 1, 0], [3, 2, 1], [4, 3, 2], [5, 4, 3]]) {
    const opts = set.map((s) => inPos.filter((n) => n.string === s));
    let best: { score: number; notes: ChordNote[] } | null = null;
    for (const a of opts[0]) for (const b of opts[1]) for (const c of opts[2]) {
      const pcs = new Set([a, b, c].map((n) => pcOf(TUNING[n.string] + n.fret)));
      if (pcs.size < 3) continue;
      const fr = [a.fret, b.fret, c.fret];
      const score = Math.max(...fr) - Math.min(...fr);
      if (!best || score < best.score) best = { score, notes: [a, b, c] };
    }
    if (best) return { notes: best.notes, muted: [], min: pos.min, max: pos.max };
  }
  return { notes: inPos, muted: [], min: pos.min, max: pos.max };
}

// ---------------------------------------------------------------------------------------------------------------
// 4-note chords in a position: one note per string on 4 strings (drop 2 on 4 neighbouring strings, drop 3 with a
// skipped string), every chord tone once, within the position (± 1 fret) and a stretch of 4 frets at most. The
// string set and each voicing are chosen for the whole progression: the voices move as little as possible.
// ---------------------------------------------------------------------------------------------------------------

/** String sets (0 = high e), most usual first: drop 2 on D-G-B-e, A-D-G-B, E-A-D-G; drop 3 on E-D-G-B, A-G-B-e. */
const FOUR_SETS: { strings: number[]; penalty: number }[] = [
  { strings: [3, 2, 1, 0], penalty: 0 },
  { strings: [4, 3, 2, 1], penalty: 0 },
  { strings: [5, 3, 2, 1], penalty: 1 },
  { strings: [4, 2, 1, 0], penalty: 1 },
  { strings: [5, 4, 3, 2], penalty: 3 }, // low and muddy: last resort
];

function fourCandidates(ch: Chord, strings: number[], lo: number, hi: number): ChordNote[][] {
  const per = strings.map((s) => {
    const out: ChordNote[] = [];
    for (let f = Math.max(0, lo); f <= hi; f++) {
      const pc = pcOf(TUNING[s] + f);
      if (ch.pcs.includes(pc)) out.push({ string: s, fret: f, label: chordLabel(ch, pc) });
    }
    return out;
  });
  const res: ChordNote[][] = [];
  const walk = (k: number, acc: ChordNote[]) => {
    if (k === strings.length) {
      const pcs = new Set(acc.map((n) => pcOf(TUNING[n.string] + n.fret)));
      if (pcs.size !== 4) return; // every chord tone, once
      const fretted = acc.map((n) => n.fret).filter((f) => f > 0);
      if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 3) return; // 4 frets at most
      res.push(acc);
      return;
    }
    per[k].forEach((n) => walk(k + 1, [...acc, n]));
  };
  walk(0, []);
  return res;
}

const pitches = (v: ChordNote[]) => v.map((n) => TUNING[n.string] + n.fret);

/** The voicings of a whole progression, as played in the given style. */
export function progressionVoicings(chords: Chord[], style: ChordStyle, keyPc: number, position: number): ChordVoicing[] {
  if (style !== "four") return chords.map((ch) => voicingOf(ch, style, keyPc, position));
  const pos = positionCells(keyPc, position);
  const lo = pos.min - 1;
  const hi = pos.max + 1;
  const centre = (pos.min + pos.max) / 2;
  let best: { cost: number; seq: ChordNote[][]; strings: number[] } | null = null;
  for (const set of FOUR_SETS) {
    const cands = chords.map((ch) => fourCandidates(ch, set.strings, lo, hi));
    if (cands.some((c) => !c.length)) continue;
    // Dynamic programming over the chords: the cheapest path, each move = how far the 4 voices travel.
    let costs = cands[0].map((v) => v.reduce((s, n) => s + Math.abs(n.fret - centre), 0) * 0.5);
    const from: number[][] = [];
    for (let i = 1; i < cands.length; i++) {
      const prev = cands[i - 1].map(pitches);
      const next: number[] = [];
      const arg: number[] = [];
      cands[i].forEach((v) => {
        const p = pitches(v);
        let bc = Infinity;
        let bj = 0;
        prev.forEach((q, j) => {
          const c = costs[j] + p.reduce((s, x, k) => s + Math.abs(x - q[k]), 0);
          if (c < bc) {
            bc = c;
            bj = j;
          }
        });
        next.push(bc + v.reduce((s, n) => s + Math.abs(n.fret - centre), 0) * 0.15);
        arg.push(bj);
      });
      costs = next;
      from.push(arg);
    }
    let end = 0;
    costs.forEach((c, j) => c < costs[end] && (end = j));
    const total = costs[end] + set.penalty * chords.length;
    if (best && total >= best.cost) continue;
    const idx = [end];
    for (let i = from.length - 1; i >= 0; i--) idx.unshift(from[i][idx[0]]);
    best = { cost: total, seq: idx.map((j, i) => cands[i][j]), strings: set.strings };
  }
  if (!best) return chords.map((ch) => voicingOf(ch, "triads", keyPc, position)); // nothing fits: the triads
  const muted = [0, 1, 2, 3, 4, 5].filter((s) => !best!.strings.includes(s));
  return best.seq.map((notes) => ({ notes, muted, min: pos.min, max: pos.max }));
}

/**
 * The key button of a progression (Explorer, Notes guides, Shell voicings, Improviser): the tonic alone for a major
 * one (« C », never « C majeur »), the key and its relative minor for a minor one (« C · en Am »), the mode played
 * for a modal vamp (« A dorien »). `t` translates (tr), `nameOf` names a pitch class.
 */
export function progressionKeyLabel(
  p: Progression,
  keyPc: number,
  nameOf: (pc: number) => string,
  t: (s: string, v?: Record<string, string | number>) => string,
): string {
  if (p.modal) return `${nameOf((keyPc + p.modal.tonic) % 12)} ${t(p.modal.name).toLowerCase()}`;
  if (p.minor) return t("{k} · en {m}", { k: nameOf(keyPc), m: `${nameOf((keyPc + 9) % 12)}m` });
  return nameOf(keyPc);
}
