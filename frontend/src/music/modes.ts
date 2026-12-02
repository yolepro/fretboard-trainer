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
  { id: "chord", name: "Nappe + basse" },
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

// ---------------------------------------------------------------------------------------------------------------
// Relative modes: the SAME notes (the major scale of the key), the centre moving from degree to degree — C Ionien,
// D Dorien, E Phrygien… The neck keeps one position; only the tonic (the « 1 »), the colours and the chord move.
// ---------------------------------------------------------------------------------------------------------------
export type Tonic = "fixed" | "relative";
export const TONICS: { id: Tonic; name: string; hint: string }[] = [
  { id: "fixed", name: "Fixe (modes parallèles)", hint: "Toujours la même tonique : ce sont les notes qui changent d’un mode à l’autre." },
  { id: "relative", name: "Suit les degrés (modes relatifs)", hint: "Toujours les notes de la gamme majeure : seul le centre se déplace (C Ionien, D Dorien, E Phrygien…)." },
];
/** Where each mode starts in the major scale (semitones above its tonic) and its degree. */
export const RELATIVE: Record<ModeId, { semi: number; roman: string; color: string }> = {
  major: { semi: 0, roman: "I", color: "La 4 et la 7 majeure : le majeur « de référence »." },
  dorian: { semi: 2, roman: "II", color: "La 6 majeure dans un mode mineur : la couleur dorienne." },
  phrygian: { semi: 4, roman: "III", color: "La ♭2, un demi-ton au-dessus de la tonique : la couleur espagnole." },
  lydian: { semi: 5, roman: "IV", color: "La ♯4 : le majeur « flottant » du Lydien." },
  mixolydian: { semi: 7, roman: "V", color: "La ♭7 dans un mode majeur : la couleur blues-rock." },
  minor: { semi: 9, roman: "VI", color: "La ♭6 et la ♭7 : le mineur naturel." },
  locrian: { semi: 11, roman: "VII", color: "La ♭5 : le plus instable, sur un accord demi-diminué." },
};
export const modeRootOf = (keyPc: number, id: ModeId, tonic: Tonic) => (tonic === "relative" ? (keyPc + RELATIVE[id].semi) % 12 : keyPc);

/**
 * The guitar's line over a relative mode, in the position (`ladder`: every note of the position, low to high):
 * from the lowest tonic up to the top of the position, down to its bottom, then back up to the starting tonic.
 * Each tonic reached on the way rings one beat, then is played again to go on. Eighth notes; returns [midi, beats].
 */
export function tonicLine(ladder: number[], tonicPc: number): [number, number][] {
  const isT = (m: number) => ((m % 12) + 12) % 12 === tonicPc;
  const start = ladder.findIndex(isT);
  if (start < 0) return [];
  const path: number[] = [];
  for (let i = start; i < ladder.length; i++) path.push(ladder[i]); // up to the top
  for (let i = ladder.length - 2; i >= 0; i--) path.push(ladder[i]); // down to the bottom
  for (let i = 1; i <= start; i++) path.push(ladder[i]); // back up to the first tonic
  const out: [number, number][] = [];
  path.forEach((m, k) => {
    const last = k === path.length - 1;
    if (k > 0 && isT(m) && !last) {
      // The tonic is played twice, straight on (two eighths, no pause): the line stays in even eighths, on the bars.
      out.push([m, 0.5]);
      out.push([m, 0.5]);
    } else out.push([m, last ? 1 : 0.5]);
  });
  return out;
}
