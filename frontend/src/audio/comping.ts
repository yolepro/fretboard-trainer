/**
 * The guitar behind a jazz improvisation (FS-101): how it voices the chords and when it strikes. Three notes on the D,
 * G and B strings, no root (the walking bass has it): the 3rd and the 7th, moving as little as they can, and a colour
 * on top (9th, 13th, else the 5th). The rhythms are written as in patterns.ts: 12 triplet steps a bar, swung later by
 * the groove (swingHits). Pure: comping.test.ts.
 */
import type { GuitarHit, Level } from "@/src/audio/patterns";
import { twoStringVoicings } from "@/src/music/guides";
import type { ImproChord } from "@/src/music/impro";
import { TUNING, pcOf } from "@/src/music/theory";

export type CompingId = "phrase" | "charleston" | "four" | "syncopated" | "held";
type Comping = {
  id: CompingId;
  name: string;
  hint: string;
  bars: string[]; // a cycle of bars, 12 triplet steps each
  max?: number; // the longest a chord rings, in beats
  level: number; // the guitar's level in the band: soft when it plays a lot
};
export const COMPINGS: Comping[] = [
  // Its strokes and its chords come from phrasing.ts; the bar here is only what a screen without them would play.
  { id: "phrase", name: "Phrasé", hint: "Comme un guitariste de jazz : des accords qui bougent, des anticipations, des silences et des relances. Jamais deux phrases pareilles à la suite.", bars: ["o....o......"], level: 1 },
  { id: "charleston", name: "Charleston", hint: "Le 1, puis le « et » du 2 : le rythme de base.", bars: ["o....o......"], level: 0.85 },
  { id: "four", name: "Quatre temps", hint: "Un accord court et doux sur chaque temps, le 2 et le 4 un peu plus forts : la guitare des big bands.", bars: ["o..x..o..x.."], max: 0.6, level: 0.5 },
  { id: "syncopated", name: "Syncopé", hint: "Quatre mesures différentes, l’accord suivant parfois joué juste avant sa mesure : le plus proche d’un vrai guitariste.", bars: ["o....o......", "..o......o..", "...o....o...", "o..o.......o"], max: 1.5, level: 0.85 },
  { id: "held", name: "Tenue", hint: "Un accord par mesure, tenu : beaucoup de place pour ton solo.", bars: ["o..........."], level: 0.8 },
];
export const compingOf = (id: CompingId) => COMPINGS.find((c) => c.id === id) ?? COMPINGS[0];

/**
 * The attacks of each chord ([start, length, level] in beats from its start), for chords of `beats` beats. A strike on
 * the « and » of 4 before a change belongs to the chord that comes: it starts at −1/3, and is not struck again on the 1.
 * Every chord is heard early: one that no strike announces by its 2nd beat (half a bar…) is struck on its first.
 */
export function compingHits(id: CompingId, beats: number[]): GuitarHit[][] {
  const c = compingOf(id);
  const starts: number[] = [];
  let total = 0;
  beats.forEach((b) => {
    starts.push(total);
    total += b;
  });
  const all: { chord: number; at: number; level: Level }[] = [];
  for (let step = 0; step < total * 3; step++) {
    const cell = c.bars[Math.floor(step / 12) % c.bars.length][step % 12];
    if (cell === ".") continue;
    const at = step / 3;
    let chord = starts.findIndex((s, i) => at >= s - 1e-6 && at < s + beats[i] - 1e-6);
    if (step % 12 === 11 && chord + 1 < beats.length && Math.abs(starts[chord + 1] - at - 1 / 3) < 0.01) chord += 1;
    else if (all.some((h) => h.chord === chord && h.at < starts[chord]) && Math.abs(at - starts[chord]) < 0.01) continue;
    all.push({ chord, at, level: cell as Level });
  }
  starts.forEach((s, chord) => {
    if (!all.some((h) => h.chord === chord && h.at <= s + 1.01)) all.push({ chord, at: s, level: "o" });
  });
  all.sort((a, b) => a.at - b.at);
  const out: GuitarHit[][] = beats.map(() => []);
  all.forEach((h, i) => {
    const next = all[i + 1]?.at ?? total;
    const free = all[i + 1] || total % 4 ? 0.9 * (next - h.at) : Math.min(0.9 * (next - h.at), 3.6);
    const len = Math.min(free, c.max ?? Infinity, starts[h.chord] + beats[h.chord] - h.at);
    out[h.chord].push(h.level === "o" ? [h.at - starts[h.chord], len] : [h.at - starts[h.chord], len, h.level]);
  });
  return out;
}

const B_STRING = 1;
/** Each chord's three notes (midis, low to high): the guide tones on two strings (guides.ts), a colour on the B string. */
export function compVoicings(chords: ImproChord[], maxFret: number): number[][] {
  let last: number | null = null;
  return twoStringVoicings(chords, 7, maxFret).map((pair, i) => {
    const c = chords[i];
    const low = pair.map((n) => n.midi).sort((a, b) => a - b);
    const frets = pair.map((n) => n.fret);
    const has = (semis: number) => c.scale.pcs.includes(pcOf(c.root + semis));
    // The colours first; the 5th, then the root, when the scale has none of them or they are out of reach.
    const colours = [...(has(2) && has(7) ? [2] : []), ...(c.quality.startsWith("7") && has(9) ? [9] : [])];
    const wanted = [...colours.map((s) => ({ pc: pcOf(c.root + s), cost: 0 })), { pc: c.fifth, cost: 3 }, { pc: c.root, cost: 9 }];
    let best = { midi: 0, cost: Infinity };
    for (let f = Math.max(0, Math.max(...frets) - 4); f <= Math.min(...frets) + 4; f++) {
      const midi = TUNING[B_STRING] + f;
      const w = wanted.find((x) => x.pc === pcOf(midi));
      if (!w || midi <= low[1] || low.some((m) => pcOf(m) === w.pc)) continue;
      const cost = w.cost + (last === null ? Math.abs(f - (frets[0] + frets[1]) / 2) : Math.abs(midi - last));
      if (cost < best.cost) best = { midi, cost };
    }
    last = best.midi;
    return [...low, best.midi];
  });
}
