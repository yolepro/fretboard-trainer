// S’exercer › Modes › Les modes sur une tonique: the 7 modes of the major scale on the same root, each with the chord
// that calls it. From the brightest to the darkest, a single note goes down a half step at each step. Edit texts here.
import { SCALES, type Formula } from "@/src/music/theory";

export type ModeId = "lydian" | "major" | "mixolydian" | "dorian" | "minor" | "phrygian" | "locrian";
export type ModeStep = {
  id: ModeId;
  name: string; // the mode
  chord: string; // after the root: « maj7(♯11) » → Cmaj7(♯11)
  tones: number[]; // the chord, semitones above the root (the extension that tells the mode apart is the last)
  changed: number | null; // index (0–6) of the degree that has just gone down, from the brightest order
  change: string; // what changed, short
  text: string; // why it sounds that way
};

/** From the brightest to the darkest (each step lowers one note). */
export const MODES_BRIGHT: ModeStep[] = [
  { id: "lydian", name: "Lydien", chord: "maj7(♯11)", tones: [0, 4, 7, 11, 18], changed: null, change: "Le plus clair.", text: "Majeur avec la ♯4 : la quarte augmentée donne la couleur « flottante » du Lydien." },
  { id: "major", name: "Ionien", chord: "maj7", tones: [0, 4, 7, 11], changed: 3, change: "♯4 → 4.", text: "Une seule note baisse d’un demi-ton : on retrouve la gamme majeure." },
  { id: "mixolydian", name: "Mixolydien", chord: "7", tones: [0, 4, 7, 10], changed: 6, change: "7 → ♭7.", text: "La septième baisse : l’accord devient un 7, la couleur blues-rock." },
  { id: "dorian", name: "Dorien", chord: "m7", tones: [0, 3, 7, 10], changed: 2, change: "3 → ♭3.", text: "La tierce baisse : on passe en mineur. La 6 majeure reste, c’est elle qui fait le Dorien." },
  { id: "minor", name: "Éolien", chord: "m7(♭6)", tones: [0, 3, 7, 10, 20], changed: 5, change: "6 → ♭6.", text: "La sixte baisse : c’est le mineur naturel, plus sombre que le Dorien." },
  { id: "phrygian", name: "Phrygien", chord: "m7(♭9)", tones: [0, 3, 7, 10, 13], changed: 1, change: "2 → ♭2.", text: "La seconde baisse : le demi-ton au-dessus de la tonique donne la couleur espagnole." },
  { id: "locrian", name: "Locrien", chord: "m7♭5", tones: [0, 3, 6, 10], changed: 4, change: "5 → ♭5.", text: "La quinte baisse : le plus sombre, sur un accord demi-diminué." },
];

/** The order of the major scale's degrees (Ionien, Dorien…): there, the note that changes is not a single one. */
export const MODES_SCALE: ModeId[] = ["major", "dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian"];

export type ModeOrder = "bright" | "scale" | "random";
export const ORDERS: { id: ModeOrder; name: string; hint: string }[] = [
  { id: "bright", name: "Du plus clair au plus sombre", hint: "Lydien, Ionien, Mixolydien, Dorien, Éolien, Phrygien, Locrien : une seule note baisse à chaque accord." },
  { id: "scale", name: "Ordre de la gamme", hint: "Ionien, Dorien, Phrygien, Lydien, Mixolydien, Éolien, Locrien (les degrés de la gamme majeure)." },
  { id: "random", name: "Au hasard", hint: "Un mode tiré au sort à chaque accord : pour reconnaître la couleur sans s’y attendre." },
];
export type Comp = "chord" | "bass" | "none";
export const COMPS: { id: Comp; name: string }[] = [
  { id: "chord", name: "Accord + basse" },
  { id: "bass", name: "Basse seule" },
  { id: "none", name: "Aucun" },
];
export type Show = "change" | "chord" | "scale";
export const SHOWS: { id: Show; name: string; hint: string }[] = [
  { id: "change", name: "La note qui change", hint: "La note qui vient de changer est entourée sur le manche." },
  { id: "chord", name: "Les notes de l’accord", hint: "Les notes de l’accord (1, 3, 5, 7) sont en couleur, la note qui change est entourée." },
  { id: "scale", name: "La gamme seule", hint: "Seule la tonique est en couleur." },
];
export const BARS = [1, 2, 4, 8];

export const modeById = (id: ModeId) => MODES_BRIGHT.find((m) => m.id === id) ?? MODES_BRIGHT[1];
export const formulaOf = (id: ModeId): Formula => SCALES.find((f) => f.id === id) ?? SCALES[0];

/** The 7 modes of a run, in the chosen order (random: a new draw, no mode twice in a row). */
export function runOf(order: ModeOrder, rand: () => number = Math.random): ModeStep[] {
  if (order === "bright") return MODES_BRIGHT;
  if (order === "scale") return MODES_SCALE.map(modeById);
  const out: ModeStep[] = [];
  for (let i = 0; i < 7; i++) {
    let m = MODES_BRIGHT[Math.floor(rand() * 7)];
    while (out.length && m.id === out[out.length - 1].id) m = MODES_BRIGHT[Math.floor(rand() * 7)];
    out.push(m);
  }
  return out;
}

/** The degree that differs from the previous mode of the run (one in « bright » order; otherwise the first different). */
export function changedDegree(prev: ModeStep | null, cur: ModeStep): number | null {
  if (!prev) return null;
  const a = formulaOf(prev.id).intervals.map((i) => i.semi);
  const b = formulaOf(cur.id).intervals.map((i) => i.semi);
  const diff = b.map((s, i) => (s !== a[i] ? i : -1)).filter((i) => i >= 0);
  return diff.length ? diff[0] : null;
}
/** All the degrees that differ from the previous mode (shown ringed). */
export function changedDegrees(prev: ModeStep | null, cur: ModeStep): number[] {
  if (!prev) return [];
  const a = formulaOf(prev.id).intervals.map((i) => i.semi);
  return formulaOf(cur.id)
    .intervals.map((iv, i) => (iv.semi !== a[i] ? i : -1))
    .filter((i) => i >= 0);
}
