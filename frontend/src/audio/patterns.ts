/**
 * Rhythm patterns (FS-77): what the drums and the guitar play in each groove, written as a grid of steps — one string
 * per instrument (« lane ») and per bar, one character per step: "x" accented, "o" normal, "g" soft (ghost note, the
 * ride's « da »…), "." nothing. backing.ts reads them to mix the drums; grooveHits() reads the guitar lane. The same
 * grid will be shown by the pattern editor (FS-77, lot 4), so a pattern is data, not code.
 *
 * A pattern is a cycle of bars (the 1st bar of the progression plays bars[0], the 2nd bars[1]…); `first` replaces
 * lanes of the very first bar (a louder crash), `fill` lanes of the last bar of a loop of 4 bars or more (a fill
 * leading back to the 1).
 *
 * Swing: in a pattern with `swing`, the last step of each beat (3 steps per beat) is the swung « da »: it falls on
 * swingRatio(tempo) of the beat — 2/3 (a triplet) up to 140 bpm, 0,69 around 180, then closer to the middle of the
 * beat as the tempo rises (0,60 at 260 bpm): a triplet swing sounds heavy and jumpy when it goes very fast.
 */
import type { DrumName } from "@/src/audio/drums";
import type { KitName } from "@/src/audio/band";
import { seeded, type Tone } from "@/src/audio/dsp";

export type Level = "x" | "o" | "g";
export type GrooveId = "rock" | "jazz" | "bossa" | "funk" | "valse" | "ballade" | "blues";
export type Lane =
  | "kick" | "snare" | "hat" | "hatOpen" | "crash" | "crashBig" | "ride" | "hatFoot" | "kickFeather" | "comp" | "bomb" | "xstick" | "shaker"
  | "bass" | "guitar";
export type DrumLane = Exclude<Lane, "bass" | "guitar">;
export type Bar = Partial<Record<Lane, string>>;
export type Pattern = {
  id: GrooveId;
  stepsPerBeat: number; // 4: sixteenths · 3: eighth-note triplets (swing, 12/8) · 2: eighths
  beatsPerBar: number; // 4, or 3 (a waltz): the progression's bars of 4 beats are then played as bars of 3
  swing: boolean;
  /** club: the recorded jazz band — its drums (CLUB) and its hollow-body guitar (band.ts). */
  kit?: "club";
  /** The bar played as bar `k`, instead of the cycle `bars`: a part that keeps changing (the jazz drums). */
  vary?: (k: number) => Bar;
  skips?: number; // walking bass: how many bars in 1 have a swung eighth leading to the 2 or the 4
  drumGain: number; // the whole kit, against the bass and the guitar
  gains?: Partial<Record<DrumLane, Partial<Record<Level, number>>>>; // this groove's levels, instead of LANES' ones
  bars: Bar[];
  first?: Bar;
  fill?: Bar;
  /** eighths: rockLine() · walking: walkOf() (backing.ts) · bossa / funk / ballad: the rhythm of the bass lane, its notes by rule. */
  bass: "eighths" | "walking" | "bossa" | "funk" | "ballad" | "boogie"; // boogie: boogieLine(), in shuffled eighths
  /** classic: the bass the app always had (3 sine partials, round and short) · upright: a recorded double bass (band.ts). */
  bassSound: "classic" | "upright";
  arp?: boolean; // the guitar picks the chord one note per step (a ballad) instead of strumming it
  riff?: boolean; // the guitar plays the blues riff on its two low strings (shuffleRiff) instead of the chord
  guitarGain: number;
  nylon?: boolean; // club: the classical guitar, played with the fingers, instead of the hollow-body
  guitarTone?: Tone; // the guitar's colour in this groove
  guitarMax?: number; // the longest a chord rings, in beats (short stabs)
  strumMs: number; // between two strings of a strummed chord
  /** How late (+) or early (−) a lane plays, in ms, by the step's place in its beat: the groove's feel. */
  feel?: Partial<Record<Lane, number[]>>;
};

/** Each lane's sound: the recorded hit (two takes of a drum take turns) and its level for "x", "o" and "g". */
export const LANES: Record<DrumLane, { sound: (level: Level, bar: number, i: number) => DrumName; gain: Record<Level, number> }> = {
  kick: { sound: (l, _k, i) => (l === "o" || i % 2 ? "kick_b" : "kick_a"), gain: { x: 1, o: 0.75, g: 0.5 } },
  snare: { sound: (l, k, i) => (l === "g" ? "snare_ghost" : (k + i) % 2 ? "snare_b" : "snare_a"), gain: { x: 1, o: 0.7, g: 0.9 } },
  hat: { sound: (_l, _k, i) => (i % 2 ? "hat_b" : "hat_a"), gain: { x: 1.15, o: 1, g: 0.6 } },
  hatOpen: { sound: () => "hat_open", gain: { x: 1, o: 0.9, g: 0.6 } },
  crash: { sound: () => "crash", gain: { x: 0.8, o: 0.6, g: 0.4 } },
  crashBig: { sound: () => "crash_big", gain: { x: 0.38, o: 0.3, g: 0.18 } },
  xstick: { sound: () => "xstick", gain: { x: 0.3, o: 0.22, g: 0.14 } },
  shaker: { sound: (l, _k, i) => (l === "x" ? "shaker_a" : i % 2 ? "shaker_b" : "shaker_c"), gain: { x: 0.13, o: 0.1, g: 0.06 } },
  ride: { sound: (l, k, i) => (l === "g" ? "ride_skip" : (k + i) % 2 ? "ride_b" : "ride_a"), gain: { x: 0.27, o: 0.22, g: 0.11 } },
  hatFoot: { sound: () => "hat_foot", gain: { x: 0.22, o: 0.18, g: 0.12 } },
  kickFeather: { sound: () => "kick_feather", gain: { x: 0.14, o: 0.09, g: 0.06 } },
  comp: { sound: (_l, k) => (k % 2 ? "comp_b" : "comp_a"), gain: { x: 0.24, o: 0.18, g: 0.12 } },
  bomb: { sound: () => "kick_bomb", gain: { x: 0.4, o: 0.3, g: 0.2 } },
};

/** The jazz kit's sounds and levels, for the lanes it plays (1: as recorded for the mock-up). */
export const CLUB: Partial<Record<DrumLane, { sound: (level: Level) => KitName; gain: Record<Level, number> }>> = {
  ride: { sound: (l) => (l === "x" ? "rideHard" : "ride"), gain: { x: 0.68, o: 0.85, g: 0.55 } },
  hatFoot: { sound: () => "foot", gain: { x: 1.25, o: 1.1, g: 0.7 } },
  kickFeather: { sound: () => "kick", gain: { x: 2.9, o: 2.4, g: 1.8 } },
  comp: { sound: () => "snare", gain: { x: 0.9, o: 0.68, g: 0.4 } },
  bomb: { sound: () => "kick", gain: { x: 4, o: 3.4, g: 2.4 } },
  xstick: { sound: () => "stick", gain: { x: 0.36, o: 0.3, g: 0.18 } },
  hat: { sound: () => "hat", gain: { x: 0.9, o: 0.7, g: 0.28 } },
};

// Rock: kick on 1, 3 and the « and » of 3 (and of 2 every other bar); snare on 2 and 4, a ghost note before the next 1;
// closed hi-hat on every eighth, opened on the last one every other bar; a crash every 4 bars; a short snare fill at the
// end of a loop of 4 bars or more. Guitar: « 1, 2, 2-and, 3-and, 4 ».
const rockA: Bar = { kick: "x.......x.x.....", snare: "....x.......x..g", hat: "o.o.o.o.o.o.o.o.", guitar: "o...o.o...o.o..." };
const rockB: Bar = { ...rockA, kick: "x.....o.x.x.....", hat: "o.o.o.o.o.o.o...", hatOpen: "..............o." };
// Swing: ride « ding, ding-da, ding, ding-da » (2 and 4 a little stronger), hi-hat (foot) on 2 and 4, the kick feathered
// on every beat, a few soft snare hits answering the ride (a figure over 4 bars); a kick on the « and » of 4 at the end
// of a loop of 4 bars or more. Guitar: the Charleston (the 1 and the « and » of 2).
const swingBar = (comp: string): Bar => ({ ride: "o..x.go..x.g", hatFoot: "...o.....o..", kickFeather: "o..o..o..o..", comp, guitar: "o....o......" });

/**
 * The jazz drums, bar `k`: the ride's « da » after the 2 and the 4 comes and goes, the snare answers now and then
 * (mostly on the « and » of 4), so no two bars in a row need sound alike — the same each time (seeded by the bar).
 */
export function clubBar(k: number): Bar {
  const rnd = seeded(k * 7919 + 11);
  const da = (p: number) => (rnd() < p ? "g" : ".");
  const ride = `o.${da(0.15)}x.${da(0.72)}o..x.${da(0.62)}`;
  const comp = Array.from({ length: 12 }, () => ".");
  for (const [step, p] of [[5, 0.13], [6, 0.13], [8, 0.13], [11, 0.26]]) if (rnd() < p) comp[step] = rnd() < 0.5 ? "o" : "g";
  return { ...swingBar(comp.join("")), ride };
}

// Bossa nova (2 bars, eighths; the user's reference tracks of 31/12/2026): cross-stick in the bossa clave (3 strokes,
// then 2), closed hi-hat on every eighth (the beats stronger), its foot on 2 and 4, the kick with the bass — 1, the
// « and » of 2, 3, the « and » of 4. Bass: root (1), root or 5th, then the 5th. The guitar has its own phrases
// (bossaStrokes, phrasing.ts); the lane here is for the screens that keep their own chords.
const bossaBar = (xstick: string, guitar: string): Bar => ({ xstick, hat: "ogogogog", kickFeather: "o..go..g", hatFoot: "..g...g.", bass: "x..oo..o", guitar });
const BOSSA = [bossaBar("x..x..o.", "o..o.o.."), bossaBar("..x..o..", ".oo..o..")];
/** The bossa drums, bar `k`: the clave never moves; a soft eighth of the hi-hat comes and goes, or two push the end of 8 bars. */
export function bossaDrums(k: number): Bar {
  const rnd = seeded(k * 6151 + 3);
  const bar = BOSSA[k % 2];
  const hat = bar.hat!.split("").map((c) => (c === "g" && rnd() < 0.14 ? "." : c));
  if (k % 8 === 7) [hat[5], hat[7]] = ["o", "o"];
  return { ...bar, hat: hat.join("") };
}
// Funk (sixteenths): a paradiddle groove — right hand on the hi-hat, left hand on the snare (ghost notes, accents on 2
// and 4), kick syncopated, the hi-hat opened at the end of every other bar; slap bass (thumb on the roots, the octave
// popped); guitar « chicken scratch »: short bright chords and muted strokes (g).
const funkBar = (hat: string, hatOpen: string, guitar: string): Bar => ({
  hat, hatOpen, snare: ".g..x.gg.g..x.gg", kick: "x..o......oo....", bass: "o..o..o...oo..oo", guitar,
});

// Jazz waltz (3/4, swung): ride « ding, ding-da, ding », hi-hat (foot) on 2, the kick feathered on the 1, a few snare
// answers; walking bass on each beat; guitar on 2 (and 3 every other bar).
const valseBar = (comp: string, guitar: string): Bar => ({ ride: "x..o.go..", hatFoot: "...o.....", kickFeather: "g........", comp, bass: "o..o..o..", guitar });
// Ballad in 12/8 (4 beats of 3 eighths): hi-hat on every eighth (the beats louder), kick on 1 and the « and » of 2,
// snare on 2 and 4 (a little late); round bass leading to the next chord; guitar picked one note per eighth.
const balladeBar: Bar = { hat: "xooxooxooxoo", snare: "...x.....x..", kick: "x....ox.....", bass: "o....oo..o.o", guitar: "xoooooxooooo" };

// Blues shuffle (FS-88, eighth-note triplets, swung): hi-hat « long-short » on every beat, snare on 2 and 4 (a ghost
// before the 4 every other bar), kick on 1 and 3 (and on the « da » of 2 every other bar); a crash to open, a triplet
// fill at the end of a loop of 4 bars or more. Bass: the boogie line 1 3 5 6 ♭7 6 5 3 in shuffled eighths; guitar: the
// 5-6 riff on the two low strings (Jimmy Reed), palm-muted.
const bluesA: Bar = { hat: "o.go.go.go.g", snare: "...x.....x..", kick: "x.....x.....", bass: "o.oo.oo.oo.o", guitar: "x.oo.ox.oo.o" };
const bluesB: Bar = { ...bluesA, snare: "...x....gx..", kick: "x....ox....." };

export const PATTERNS: Record<GrooveId, Pattern> = {
  rock: {
    id: "rock",
    stepsPerBeat: 4,
    beatsPerBar: 4,
    swing: false,
    drumGain: 0.6,
    bars: [{ ...rockA, crash: "o..............." }, rockB, rockA, rockB],
    first: { crash: "x..............." },
    fill: { snare: "....x.......ooxx", hat: "o.o.o.o.o.o.....", hatOpen: "................" },
    bass: "eighths",
    bassSound: "classic",
    guitarGain: 0.32,
    strumMs: 18,
  },
  jazz: {
    id: "jazz",
    stepsPerBeat: 3,
    beatsPerBar: 4,
    swing: true,
    drumGain: 1,
    bars: [swingBar("........o..."), swingBar(".....o.....o"), swingBar("............"), swingBar("..o...o.....")],
    fill: { bomb: "...........o" },
    kit: "club",
    vary: clubBar,
    skips: 0.45,
    bass: "walking",
    bassSound: "upright",
    guitarGain: 1, // the recorded guitar carries its level and its tone
    strumMs: 14,
    feel: { ride: [-2, -2, -2], bass: [4, 4, 4], guitar: [4, 4, 4] }, // the ride just ahead, the bass and the guitar just behind
  },
  bossa: {
    id: "bossa",
    stepsPerBeat: 2,
    beatsPerBar: 4,
    swing: false,
    drumGain: 1,
    kit: "club",
    gains: { kickFeather: { x: 3.4, o: 2.9, g: 2.2 } },
    bars: BOSSA,
    vary: bossaDrums,
    bass: "bossa",
    bassSound: "upright",
    guitarGain: 1,
    guitarMax: 2,
    nylon: true,
    strumMs: 4, // the fingers, all together
    feel: { hat: [-3, -3], xstick: [0, 2], bass: [5, 5], guitar: [2, 2] }, // straight; the bass just behind
  },
  funk: {
    id: "funk",
    stepsPerBeat: 4,
    beatsPerBar: 4,
    swing: false,
    drumGain: 0.85,
    gains: {
      hat: { x: 0.57, o: 0.38, g: 0.23 },
      hatOpen: { x: 0.42, o: 0.34, g: 0.2 },
      snare: { x: 0.72, o: 0.55, g: 0.2 },
      kick: { x: 0.8, o: 0.6, g: 0.4 },
    },
    bars: [
      { ...funkBar("x.og.o..x.og.o..", "................", "x..o..o.ggoxg.og"), crashBig: "x..............." },
      funkBar("x.og.o..x.og....", ".............o..", "x..o..o.ggoxg.og"),
      funkBar("x.og.o..x.og.o..", "................", "x..o..o.ggoog.og"),
      funkBar("x.og.o..x.og....", ".............o..", "x..o..o.ggoog.og"),
    ],
    bass: "funk",
    bassSound: "classic",
    guitarGain: 0.34,
    guitarTone: { hp: 140, lp: 9000, peaks: [[1500, 3, 1], [4000, 2, 1]] },
    guitarMax: 0.4,
    strumMs: 3,
    feel: { hat: [0, 9, 0, 9], guitar: [0, 9, 0, 9], snare: [0, 9, 0, 9], bass: [0, 9, 0, 9] }, // sixteenths « in the pocket »
  },
  valse: {
    id: "valse",
    stepsPerBeat: 3,
    beatsPerBar: 3,
    swing: true,
    drumGain: 1,
    kit: "club",
    bars: [
      valseBar(".ggggg...", "...o..x.."),
      valseBar(".........", "...o....."),
      valseBar(".ggggg...", "...o..x.."),
      valseBar(".......g.", "...o....."),
      valseBar(".ggggg...", "...o..x.."),
      valseBar(".........", "...o..x.."),
      valseBar(".........", "...o..x.."),
      valseBar(".......g.", "...o....."),
    ],
    bass: "walking",
    bassSound: "upright",
    guitarGain: 1,
    guitarMax: 1.6,
    strumMs: 14,
    feel: { ride: [-2, -2, -2], bass: [4, 4, 4], guitar: [4, 4, 4] },
  },
  blues: {
    id: "blues",
    stepsPerBeat: 3,
    beatsPerBar: 4,
    swing: true,
    drumGain: 0.8,
    gains: { hat: { x: 0.75, o: 0.6, g: 0.38 }, snare: { x: 0.8, o: 0.62, g: 0.22 }, kick: { x: 0.85, o: 0.65, g: 0.45 } },
    bars: [bluesA, bluesB, bluesA, bluesB],
    first: { crash: "x..........." },
    fill: { snare: "...x..g..xox" },
    bass: "boogie",
    bassSound: "classic",
    riff: true,
    guitarGain: 0.36,
    guitarTone: { hp: 90, lp: 3600, peaks: [[900, 1.2, 1.4]] }, // a small amp, warm, a little mid push
    guitarMax: 0.5,
    strumMs: 6,
    feel: { snare: [8, 8, 8] }, // the backbeat sits back
  },
  ballade: {
    id: "ballade",
    stepsPerBeat: 3,
    beatsPerBar: 4,
    swing: false,
    drumGain: 0.85,
    gains: { hat: { x: 0.3, o: 0.2, g: 0.13 }, snare: { x: 0.72, o: 0.55, g: 0.2 }, kick: { x: 0.8, o: 0.6, g: 0.4 }, crash: { x: 0.38, o: 0.3, g: 0.18 } },
    bars: [{ ...balladeBar, crash: "x..........." }, balladeBar, balladeBar, balladeBar],
    fill: { snare: "...x.....ggo" },
    bass: "ballad",
    bassSound: "upright",
    arp: true,
    guitarGain: 0.34,
    guitarTone: { lp: 7500 },
    strumMs: 0,
    feel: { snare: [12, 12, 12], guitar: [4, 4, 4] }, // the backbeat laid back
  },
};

/** A lane's level in a groove: the pattern's own, else the lane's. */
export const gainOf = (p: Pattern, lane: DrumLane, level: Level) => p.gains?.[lane]?.[level] ?? ((p.kit === "club" && CLUB[lane]) || LANES[lane]).gain[level];
/** How late (ms) a hit of this lane falls at this step of its beat. */
export const feelOf = (p: Pattern, lane: Lane, step: number) => p.feel?.[lane]?.[step % p.stepsPerBeat] ?? 0;

/**
 * Where the swung « da » falls in the beat (0…1) at this tempo (quarter notes per minute): a triplet up to 140, a
 * little later at 180 (0,69: measured on the user's reference tracks, and chosen by ear), then closer to the middle.
 */
export function swingRatio(tempo: number): number {
  if (tempo <= 140) return 2 / 3;
  if (tempo <= 190) return Math.min(0.69, 2 / 3 + ((tempo - 140) * (0.69 - 2 / 3)) / 40);
  return Math.max(0.54, 0.69 - ((tempo - 190) * 0.09) / 70);
}

/** The step's place in its bar, in beats. */
export function stepBeat(p: Pattern, step: number, tempo: number): number {
  const beat = Math.floor(step / p.stepsPerBeat);
  const sub = step % p.stepsPerBeat;
  if (p.swing && p.stepsPerBeat === 3 && sub === 2) return beat + swingRatio(tempo);
  return beat + sub / p.stepsPerBeat;
}

/** The lanes of bar `k` of a loop of `total` bars: the cycle, then the first bar's and the fill's changes. */
export function barOf(p: Pattern, k: number, total: number): Bar {
  let bar = p.vary ? p.vary(k) : p.bars[k % p.bars.length];
  if (k === 0 && p.first) bar = { ...bar, ...p.first };
  if (p.fill && total >= 4 && k === total - 1) bar = { ...bar, ...p.fill };
  return bar;
}

/** The hits of one lane in a bar: { beat, level, i, step } (i: the hit's rank in the bar, for the takes that alternate). */
export function hitsOf(p: Pattern, cells: string | undefined, tempo: number): { beat: number; level: Level; i: number; step: number }[] {
  const out: { beat: number; level: Level; i: number; step: number }[] = [];
  if (!cells) return out;
  for (let s = 0; s < cells.length; s++) {
    const c = cells[s];
    if (c === "x" || c === "o" || c === "g") out.push({ beat: stepBeat(p, s, tempo), level: c, i: out.length, step: s });
  }
  return out;
}

/** An attack of the guitar: [start, length] in beats from the chord's start, and how it is struck (else "o"). */
export type GuitarHit = [number, number] | [number, number, Level];

/**
 * The guitar's attacks in a chord of `beats` beats starting at beat `startBeat` of the progression (beats of the
 * groove's own bars: 3 a bar in a waltz). The pattern's
 * guitar lane, bar after bar from the chord's start (the bar of the cycle: the progression's bar where the chord
 * starts, then the next ones), each attack held until 9/10 of the way to the next one (at most `guitarMax` beats) and
 * cut where the chord ends.
 */
export function guitarHits(p: Pattern, beats: number, tempo: number, startBeat = 0): GuitarHit[] {
  const B = p.beatsPerBar;
  const first = Math.floor(startBeat / B);
  const all: { at: number; level: Level }[] = [];
  for (let j = 0; j * B < beats + B; j++)
    hitsOf(p, p.bars[(first + j) % p.bars.length].guitar, tempo).forEach((h) => all.push({ at: j * B + h.beat, level: h.level }));
  const out: GuitarHit[] = [];
  all.forEach((h, j) => {
    if (h.at >= beats) return;
    const next = j + 1 < all.length ? all[j + 1].at : h.at + B;
    let len = Math.min(0.9 * (next - h.at), beats - h.at);
    if (p.guitarMax) len = Math.min(len, p.guitarMax);
    out.push(h.level === "o" ? [h.at, len] : [h.at, len, h.level]);
  });
  return out;
}

/**
 * Moves swung attacks written on the triplet (the « and » at 2/3 of a beat, as the Shell voicings rhythms are) to where
 * the swing falls at this tempo; each attack keeps its end. Straight attacks are left alone.
 */
export function swingHits(hits: GuitarHit[], tempo: number): GuitarHit[] {
  const r = swingRatio(tempo);
  if (r === 2 / 3) return hits;
  return hits.map((h) => {
    const [a, l] = h;
    const f = a - Math.floor(a);
    if (Math.abs(f - 2 / 3) > 0.01) return h;
    const a2 = Math.floor(a) + r;
    const l2 = Math.max(0.05, l + a - a2);
    return h.length === 3 ? [a2, l2, h[2]] : [a2, l2];
  });
}

/**
 * The boogie bass of the blues (FS-88): semitones above the chord's root, one per shuffled eighth — 1 3 5 6 ♭7 6 5 3 on
 * a major or dominant chord, 1 ♭3 4 5 ♭7 5 4 ♭3 on a minor one (`tones`: 3rd, 5th, 7th), bar after bar. `toNext`: the
 * next root, in semitones above this one — the last eighth then leads into it by a half step (from under when the line
 * goes up to it, from over when it goes down).
 */
export function boogieLine(tones: number[], eighths: number, toNext?: number): number[] {
  const fig = tones[0] === 3 ? [0, 3, 5, 7, 10, 7, 5, 3] : [0, 4, 7, 9, 10, 9, 7, 4];
  const out = Array.from({ length: eighths }, (_, e) => fig[e % 8]);
  const off = toNext === undefined ? 0 : ((toNext % 12) + 12) % 12;
  if (off !== 0 && eighths >= 4) {
    const t = off <= 6 ? off : off - 12;
    out[eighths - 1] = t > 0 ? t - 1 : t + 1;
  }
  return out;
}

/** The blues riff (FS-88): the upper note over the root, eighth `e` of the chord — 5 5 6 6, then 5 5 6 6 or ♭7 ♭7 6 6. */
export function shuffleRiff(e: number): number {
  const fig = Math.floor(e / 8) % 2 ? [7, 7, 9, 9, 10, 10, 9, 9] : [7, 7, 9, 9, 7, 7, 9, 9];
  return fig[e % 8];
}
