// Explorer › Harmonie › Les degrés de la gamme: the 7 four-note chords of a major key, their function (tonic,
// subdominant, dominant) and why chords of the same function can replace each other. Edit the texts here.
import { QUALITIES, chordLabel, type Chord, type ChordVoicing, type ChordNote } from "@/src/music/progressions";
import { TUNING, pcOf } from "@/src/music/theory";
import type { ThemeColors } from "@/src/theme";

export type Fn = "T" | "SD" | "D";
export const FUNCTIONS: Record<Fn, { name: string; /** theme token (1.116) */ color: keyof ThemeColors; bg: keyof ThemeColors; feel: string; role: string }> = {
  T: {
    name: "Tonique",
    color: "fnT",
    bg: "fnTBg",
    feel: "Repos, la maison",
    role: "Repos : la musique est « à la maison ». Un morceau commence et finit souvent sur la tonique.",
  },
  SD: {
    name: "Sous-dominante",
    color: "fnSD",
    bg: "fnSDBg",
    feel: "Départ, préparation",
    role: "Départ : on s’éloigne de la maison. Elle prépare la dominante (IV – V, ii – V).",
  },
  D: {
    name: "Dominante",
    color: "fnD",
    bg: "fnDBg",
    feel: "Tension vers la tonique",
    role: "Tension : elle contient le triton (la 4 et la 7 de la gamme) qui appelle la tonique. V – I est la résolution la plus forte.",
  },
};
export const FN_ORDER: Fn[] = ["T", "SD", "D"];

/** The 7 degrees: semitones above the tonic, 4-note quality (QUALITIES key), function. */
const DEGREES: { roman: string; semi: number; quality: string; fn: Fn }[] = [
  { roman: "IΔ", semi: 0, quality: "∆7", fn: "T" },
  { roman: "IIm7", semi: 2, quality: "m7", fn: "SD" },
  { roman: "IIIm7", semi: 4, quality: "m7", fn: "T" },
  { roman: "IVΔ", semi: 5, quality: "∆7", fn: "SD" },
  { roman: "V7", semi: 7, quality: "7", fn: "D" },
  { roman: "VIm7", semi: 9, quality: "m7", fn: "T" },
  { roman: "VIIø", semi: 11, quality: "ø", fn: "D" },
];
/** How a quality is written after the chord name. */
export const SYMBOL: Record<string, string> = { "∆7": "Δ", m7: "m7", "7": "7", ø: "ø", "6": "6", m6: "m6", "°7": "°7" };

export type DegreeChord = Chord & { fn: Fn; deg: number };
export const degreeChords = (keyPc: number): DegreeChord[] =>
  DEGREES.map((d, deg) => {
    const root = pcOf(keyPc + d.semi);
    return { root, quality: d.quality, roman: d.roman, pcs: QUALITIES[d.quality].map((i) => pcOf(root + i)), fn: d.fn, deg };
  });

/** Why two degrees of the same function are interchangeable (key: lower degree index - higher one). */
const WHY: Record<string, string> = {
  "0-5": "VIm7 est le relatif mineur de IΔ : même armure, même centre. Remplacer IΔ par VIm7 garde le repos, en plus sombre.",
  "0-2": "IIIm7 contient la tierce, la quinte et la septième de IΔ : une tonique plus légère, souvent de passage.",
  "2-5": "Deux toniques mineures voisines dans le cycle des quintes : iii – vi s’enchaînent naturellement.",
  "1-3": "IIm7 est le relatif mineur de IVΔ : c’est IV avec la sixte à la basse. ii – V – I et IV – V – I disent la même chose.",
  "4-6": "VIIø = V7 sans sa fondamentale : les deux gardent le triton qui appelle la tonique.",
};
export const whyOf = (a: number, b: number) => WHY[`${Math.min(a, b)}-${Math.max(a, b)}`] ?? "";
export const commonPcs = (a: Chord, b: Chord) => a.pcs.filter((p) => b.pcs.includes(p));

// ---------- 4-note shapes: one position per chord, its root on the chosen bass string ----------
// Strings 6 → 1, offsets from the root's fret, null = muted. Bass on 6 and 5: drop 3 (the string between the root and the
// rest is muted by the fingers); bass on 4: drop 2 on the 4 highest strings.
export type Bass = 6 | 5 | 4;
export const BASSES: Bass[] = [6, 5, 4];
const SHAPES: Record<Bass, Record<string, (number | null)[]>> = {
  6: { "∆7": [0, null, 1, 1, 0, null], m7: [0, null, 0, 0, 0, null], "7": [0, null, 0, 1, 0, null], ø: [0, null, 0, 0, -1, null] },
  5: { "∆7": [null, 0, 2, 1, 2, null], m7: [null, 0, 2, 0, 1, null], "7": [null, 0, 2, 0, 2, null], ø: [null, 0, 1, 0, 1, null] },
  4: { "∆7": [null, null, 0, 2, 2, 2], m7: [null, null, 0, 2, 1, 1], "7": [null, null, 0, 2, 1, 2], ø: [null, null, 0, 1, 1, 1] },
};
const OPEN_PC: Record<Bass, number> = { 6: 4, 5: 9, 4: 2 }; // E, A, D
/**
 * The root's fret on the bass string: the lowest one where the whole shape is fretted (no open string, frets 1 to 12),
 * so the shape is always the same movable shape and the muted strings can be damped by the fingers.
 */
const rootFret = (ch: Chord, s: Bass) => {
  const low = Math.min(...SHAPES[s][ch.quality].filter((o): o is number => o !== null));
  const f = pcOf(ch.root - OPEN_PC[s]);
  return f + low < 1 ? f + 12 : f;
};
export function degreeVoicing(ch: Chord, bass: Bass, up = 0): ChordVoicing & { bass: Bass } {
  const r = rootFret(ch, bass) + up;
  const notes: ChordNote[] = [];
  const muted: number[] = [];
  SHAPES[bass][ch.quality].forEach((o, i) => {
    const string = 5 - i; // shape index 0 = low E = Fretboard string 5
    if (o === null) return void muted.push(string);
    const fret = o + r;
    notes.push({ string, fret, label: chordLabel(ch, TUNING[string] + fret) });
  });
  const frets = notes.map((n) => n.fret);
  return { notes, muted, min: Math.min(...frets), max: Math.max(...frets), bass };
}

/**
 * The 7 voicings of the key (index = degree).
 * - "string": every root on the chosen bass string (the positions follow one another along the neck);
 * - "zone": IΔ on the chosen bass string, every other chord in the shape (bass on 6, 5 or 4) closest to it, so the 7 chords
 *   stay in a few frets and the hand barely moves.
 */
export type Placement = "string" | "zone";
const MAX_FRET = 15;
export function keyVoicings(chords: Chord[], bass: Bass, placement: Placement): (ChordVoicing & { bass: Bass })[] {
  if (placement === "string") return chords.map((c) => degreeVoicing(c, bass));
  const anchor = degreeVoicing(chords[0], bass);
  const center = (v: ChordVoicing) => (v.min + v.max) / 2;
  const c0 = center(anchor);
  return chords.map((ch, i) => {
    if (i === 0) return anchor;
    let best: (ChordVoicing & { bass: Bass }) | null = null;
    let bestD = Infinity;
    for (const s of [bass, ...BASSES.filter((b) => b !== bass)]) {
      for (const up of [0, 12]) {
        const v = degreeVoicing(ch, s, up);
        if (v.max > MAX_FRET) continue;
        const d = Math.abs(center(v) - c0);
        if (d < bestD - 0.01) {
          best = v;
          bestD = d;
        }
      }
    }
    return best ?? degreeVoicing(ch, bass);
  });
}

// ---------- Fonctions: a progression where each chord can be swapped for one of the same function ----------
export const START = [0, 3, 4, 0];
const NAMES: Record<string, string> = {
  "0,3,4,0": "I – IV – V – I · Les bases du rock",
  "0,1,4,0": "I – ii – V – I · le ii remplace le IV",
  "5,3,4,0": "vi – IV – V – I · le vi remplace le I",
  "0,3,6,0": "I – IV – vii – I · le viiø remplace le V",
  "0,1,4,5": "I – ii – V – vi · cadence rompue (vi au lieu de I)",
  "0,3,4,5": "I – IV – V – vi · cadence rompue (vi au lieu de I)",
  "2,1,4,0": "iii – ii – V – I",
  "5,1,4,0": "vi – ii – V – I · le turnaround",
};
export const progName = (p: number[]) => NAMES[p.join(",")];
/** The next degree of the same function (tapping a chord of the progression). */
export const swapDegree = (deg: number) => {
  const fn = DEGREES[deg].fn;
  const same = DEGREES.map((d, i) => (d.fn === fn ? i : -1)).filter((i) => i >= 0);
  return same[(same.indexOf(deg) + 1) % same.length];
};
export const fnOfDegree = (deg: number) => DEGREES[deg].fn;
export const SWAP_NOTE: Record<Fn, string> = {
  T: "Tonique : IΔ, IIIm7 et VIm7 se remplacent. VIm7 est le relatif mineur de IΔ (3 notes communes).",
  SD: "Sous-dominante : IIm7 et IVΔ se remplacent. IIm7 est le relatif mineur de IVΔ (3 notes communes).",
  D: "Dominante : V7 et VIIø se remplacent. VIIø = V7 sans la fondamentale, avec le même triton qui appelle la tonique.",
};
