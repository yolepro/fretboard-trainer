/**
 * A swing backing track (S’exercer › Shell voicings): a walking bass, the ride cymbal (« ding, ding-da ding »), the
 * hi-hat on 2 and 4 — synthesized — and, on iOS / Android, the guitar comping (the samples) and the metronome, all
 * mixed AHEAD into one sound: the rhythm cannot drift. On the web the guitar is played live (no samples to mix).
 * Swing: the off-beat eighth falls on the last third of the beat.
 */
import { decodeInt16, mixClickInto, mixNoteInto, pcmRate } from "@/src/audio/render";
import type { DrumName } from "@/src/audio/drums";
import { mixLevels } from "@/src/audio/mix";

export type SwingChord = {
  root: number; // pc
  tones: number[]; // semitones above the root: 3rd, 5th, 7th (the walking bass)
  second?: number; // the scale's 2nd, in semitones (1 in phrygian / locrian); 2 when left out
  beats: number; // how long the chord lasts (the whole progression: whole bars of 4)
  hits: [number, number][]; // the guitar attacks: [start, length] in beats from the chord's start
  comp: number[] | null; // the guitar chord (midis, low to high), or null
};
export type SwingSpec = {
  style?: "swing" | "rock"; // rock: straight eighths — bass in eighths (rockLine), kick 1 and 3, snare 2 and 4, closed hi-hat
  chords: SwingChord[];
  tempo: number; // quarter notes per minute
  metronome: boolean;
  volume: number;
  /** Bars of clicks before the first chord (E2): the count-in, in the same sound — it cannot drift. */
  countIn?: number;
};

const WEB_RATE = 22050;
const DRUM_GAIN = 0.6; // the recorded kit, against the bass and the guitar
const SWING = 2 / 3;
const STRUM_MS = 18;

/**
 * The rock bass of a chord, in eighth notes: the root on each 1 and under the kick, and a figure of the chord's tones
 * each bar, taking turns (root – octave – fifth, a walk up through the 3rd, root and 5th, a « boogie » 5th – 6th on a
 * major chord). The last two eighths of the chord lead to the next one: the chord's 5th, then a half step into the
 * next root. Bars of the same chord vary; the line stays in E1 … G3.
 */
export function rockLine(c: SwingChord, nextRoot: number, k = 0): number[] {
  const r = bassRoot(c.root);
  const [third = 4, fifth = 7, seventh = 10] = c.tones;
  const major = third === 4 && fifth === 7 && seventh >= 10;
  const figs = [
    [0, 0, 12, 12, 7, 7, 0, 0],
    [0, 0, 0, 0, third, third, fifth, fifth],
    [0, 0, 0, 0, fifth, fifth, 0, 0],
    ...(major ? [[0, 0, fifth, fifth, 9, 9, fifth, fifth]] : [[0, 0, 12, 12, 0, 0, fifth, fifth]]),
  ].map((f) => f.map((x) => (x === 7 ? fifth : x)));
  const n = c.beats * 2;
  const out: number[] = [];
  for (let e = 0; e < n; e++) {
    const bar = Math.floor(e / 8);
    out.push(inRange(r + figs[(k + bar) % figs.length][e % 8]));
  }
  // Into the next chord: the chord's 5th, then a half step from its root (where it will be played: bassRoot), from
  // under when the line goes up to it, from over when it goes down.
  const next = bassRoot(nextRoot);
  if (n >= 4 && next !== r) {
    out[n - 2] = inRange(nearest(r + fifth, next)); // the octave nearest to where the line goes
    out[n - 1] = next > out[n - 2] ? next - 1 : next + 1;
  }
  return out;
}

/** E1 (28) … D♯2 (39): the root of the walking bass. */
const bassRoot = (pc: number) => 28 + ((pc - 4 + 12) % 12);

/** The nearest octave of `pc`-note `n` to `from`. */
const nearest = (n: number, from: number) => n + 12 * Math.round((from - n) / 12);
/** Keeps a bass note in E1 … G3 (28 … 55). */
const inRange = (n: number) => (n < 28 ? n + 12 : n > 55 ? n - 12 : n);

/**
 * The bass line of one chord (M7): the root on the 1, then a figure that changes from chord to chord — chord tones up,
 * a scale step, down from the octave — and the way to the next root: a half step under or above it, its 5th
 * (« dominant approach »), or an enclosure (a step above, a half step under). `k`: the chord's place, so the figures
 * vary but each pass of the loop sounds the same.
 */
export function walkOf(c: SwingChord, nextRoot: number, k = 0): number[] {
  const r = bassRoot(c.root);
  const [third, fifth, seventh] = c.tones;
  const beats = c.beats;
  if (beats <= 1) return [r];
  const target = bassRoot(nextRoot);
  const chromatic = (last: number) => {
    const t = nearest(target, last);
    const n = last > t ? t + 1 : t - 1;
    return inRange(n === last ? (n > t ? t - 1 : t + 1) : n); // never the same note twice: from the other side
  };
  if (beats > 4) {
    // A long chord (a mode held 4 bars…): a new figure each bar, each one coming back to the root, the last one going
    // to the next chord — never the same note held bar after bar.
    const sizes: number[] = [];
    let rest = beats;
    while (rest > 4) {
      sizes.push(rest === 5 ? 3 : 4); // 5 beats: 3 + 2, so no bar is a lone note
      rest -= sizes[sizes.length - 1];
    }
    sizes.push(rest);
    // Inside the chord: chord tones only (the scale may not have a major 2nd), back to the root on each 1.
    const inner = (n: number, f: number): number[] => {
      const back = inRange(r - 1); // a half step under the root, to come back to it
      const figs = [
        [r, r + third, r + fifth, r + seventh],
        [r, r + 12, r + seventh, r + fifth],
        [r, r + fifth, r + 12, r + seventh],
        [r, r + third, r + fifth, back],
        [r, r + fifth, r + third, back],
      ];
      return figs[f % figs.length].slice(0, n).map(inRange);
    };
    return sizes.flatMap((n, j) => (j === sizes.length - 1 ? walkOf({ ...c, beats: n }, nextRoot, k * 3 + j) : inner(n, k * 3 + j)));
  }
  if (beats === 2) return [r, chromatic(r)];
  if (beats === 3) return [r, r + fifth, chromatic(r + fifth)];
  let line: number[];
  switch (k % 5) {
    case 1: // a scale step: 1 – 2 – 3, then the half step
      line = [r, r + (c.second ?? 2), r + third];
      line.push(chromatic(line[2]));
      break;
    case 2: {
      // chord tones up, then the 5th of the next root (the dominant approach)
      line = [r, r + third, r + fifth];
      const d = nearest(target + 7, r + fifth);
      const dom = inRange(Math.abs(d - (r + fifth)) <= 7 ? d : nearest(target - 5, r + fifth));
      line.push(dom === inRange(r + fifth) ? chromatic(r + fifth) : dom); // back to its own root: the 5th is already there
      break;
    }
    case 3: // down from the octave: 1 – 8 – 7, then the half step
      line = [r, r + 12, r + seventh];
      line.push(chromatic(line[2]));
      break;
    case 4: {
      // an enclosure of the next root: a whole step above it, then a half step under it
      line = [r, r + third];
      const t = nearest(target, r + third);
      line.push(inRange(t + (nextRoot === c.root ? c.second ?? 2 : 2)), inRange(t - 1));
      break;
    }
    default: // 1 – 3 – 5, then the half step
      line = [r, r + third, r + fifth];
      line.push(chromatic(line[2]));
  }
  return line.map(inRange);
}

// Each sound is synthesized once (per rate, per bass note) and then added where it falls: fast enough on a phone.
const cache = new Map<string, Float32Array>();
function bassSound(rate: number, midi: number): Float32Array {
  const key = `b${rate}:${midi}`;
  let s = cache.get(key);
  if (!s) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const len = Math.round(1.2 * rate);
    const att = Math.round(0.006 * rate);
    s = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const w = (2 * Math.PI * f * i) / rate;
      const env = i < att ? i / att : Math.exp(-(i - att) / (0.32 * rate));
      s[i] = env * (Math.sin(w) + 0.45 * Math.sin(2 * w) + 0.18 * Math.sin(3 * w));
    }
    cache.set(key, s);
  }
  return s;
}
/**
 * A hit of the drum kits (rock and jazz) — a real kit, recorded (DRS Kit by DrumGizmo, CC BY 4.0: src/audio/drums.ts), loaded on
 * first use and resampled if the mix runs at another rate.
 */
function drumSound(rate: number, name: DrumName): Float32Array {
  const key = `d${rate}:${name}`;
  let s = cache.get(key);
  if (!s) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const D = require("@/src/audio/drums") as typeof import("@/src/audio/drums");
    const src = decodeInt16(D.DRUMS[name]);
    if (rate === D.DRUM_RATE) s = src;
    else {
      const k = D.DRUM_RATE / rate;
      s = new Float32Array(Math.floor(src.length / k));
      for (let i = 0; i < s.length; i++) {
        const x = i * k;
        const j = Math.floor(x);
        s[i] = src[j] + (j + 1 < src.length ? (src[j + 1] - src[j]) * (x - j) : 0);
      }
    }
    cache.set(key, s);
  }
  return s;
}

/** A metronome click synthesized (the web has no click samples to mix): a short « tick », higher on the 1. */
function clickSound(rate: number, accent: boolean): Float32Array {
  const key = `c${rate}:${accent ? 1 : 0}`;
  let s = cache.get(key);
  if (!s) {
    const len = Math.round(0.04 * rate);
    const f = accent ? 1800 : 1200;
    s = new Float32Array(len);
    for (let i = 0; i < len; i++) s[i] = Math.exp(-i / (0.006 * rate)) * Math.sin((2 * Math.PI * f * i) / rate);
    cache.set(key, s);
  }
  return s;
}

/**
 * Adds a sound at `at`, cut after `len` samples with a 30 ms fade. `wrap`: what rings past the end goes on from that
 * sample (the start of the loop), so a cymbal is not cut where the loop starts again.
 */
function add(mix: Float32Array, src: Float32Array, at: number, gain: number, len = Infinity, rate = 22050, wrap?: number) {
  const fade = Math.round(0.03 * rate);
  const end = Math.min(src.length, len + fade);
  for (let i = 0; i < end; i++) {
    let p = at + i;
    if (p >= mix.length) {
      if (wrap === undefined || mix.length <= wrap) break;
      p = wrap + ((p - mix.length) % (mix.length - wrap));
    }
    mix[p] += gain * src[i] * (i > len ? 1 - (i - len) / fade : 1);
  }
}

/** The whole progression, once (it loops seamlessly: the last approach note leads to the first chord). */
export function renderSwing(spec: SwingSpec): { mix: Float32Array; rate: number; barMs: number; guitarMixed: boolean; countInMs: number } {
  const samplesRate = pcmRate();
  const rate = samplesRate || WEB_RATE;
  const beatMs = 60000 / spec.tempo;
  const barMs = 4 * beatMs;
  const totalBeats = spec.chords.reduce((t, c) => t + c.beats, 0);
  const totalBars = Math.ceil(totalBeats / 4);
  const countInMs = Math.max(0, spec.countIn ?? 0) * barMs;
  const len = (ms: number) => Math.round((ms * rate) / 1000); // a duration
  const at = (ms: number) => len(ms + countInMs); // a moment of the progression (after the count-in)
  const mix = new Float32Array(len(countInMs + totalBars * barMs));
  const v = spec.volume * mixLevels.drums; // the drums (Réglages › Audio › Mixage, E7)
  const vb = spec.volume * mixLevels.bass; // the bass
  const vg = spec.volume * mixLevels.guitar;
  const vc = spec.volume * mixLevels.click;
  const rock = spec.style === "rock";
  // A click: the samples (iOS / Android), else synthesized (web).
  const click = (accent: boolean, pos: number, gain: number) => (samplesRate ? mixClickInto(mix, accent, pos, gain) : add(mix, clickSound(rate, accent), pos, gain * 0.6, Infinity, rate));
  // The count-in: one click per beat, the 1 accented.
  for (let b = 0; b < Math.round(countInMs / beatMs); b++) click(b % 4 === 0, len(b * beatMs), 0.55 * vc);
  // The drums (and the metronome), bar after bar.
  for (let k = 0; k < totalBars; k++) {
    const tb = k * barMs;
    if (rock) {
      // A real kit (drumSound). Kick on 1, 3 and the « and » of 3 (and of 2 every other bar); snare on 2 and 4, a ghost
      // note before the next 1; closed hi-hat on every eighth, opened on the last one every other bar; a crash every
      // 4 bars; a short snare fill at the end of a loop of 4 bars or more. Two hits of each drum take turns, so the
      // same sound is never repeated like a machine.
      const d = (name: DrumName, b: number, gain: number) => add(mix, drumSound(rate, name), at(tb + b * beatMs), gain * DRUM_GAIN * v, Infinity, rate, at(0));
      const odd = k % 2 === 1;
      const fill = totalBars >= 4 && k === totalBars - 1;
      [0, 2, 2.5].forEach((b, j) => d(j % 2 ? "kick_b" : "kick_a", b, 1));
      if (odd) d("kick_b", 1.5, 0.75);
      d(k % 2 ? "snare_b" : "snare_a", 1, 1);
      if (fill) [3, 3.25, 3.5, 3.75].forEach((b, j) => d(j % 2 ? "snare_b" : "snare_a", b, 0.55 + 0.15 * j));
      else {
        d(k % 2 ? "snare_a" : "snare_b", 3, 1);
        d("snare_ghost", 3.75, 0.9);
      }
      for (let e = 0; e < (fill ? 6 : 8); e++) {
        if (odd && e === 7) d("hat_open", 3.5, 0.9);
        else d(e % 2 ? "hat_b" : "hat_a", e * 0.5, 1);
      }
      if (k % 4 === 0) d("crash", 0, k === 0 ? 0.8 : 0.6);
      if (spec.metronome) for (let b = 0; b < 4; b++) click(b === 0, at(tb + b * beatMs), 0.5 * vc);
      continue;
    }
    // Swing, the same recorded kit (sticks). Ride: ding (1), ding-da (2, and), ding (3), ding-da (4, and) — short and
    // soft, the 2 and 4 a little stronger, the « da » softer; hi-hat (foot) on 2 and 4; the kick feathered on every beat;
    // a few soft snare hits answering the ride (comping, a figure over 4 bars); a kick on the « and » of 4 at the end
    // of a loop of 4 bars or more, to set up the 1.
    const j = (name: DrumName, b: number, gain: number) => add(mix, drumSound(rate, name), at(tb + b * beatMs), gain * v, Infinity, rate, at(0));
    [0, 1, 1 + SWING, 2, 3, 3 + SWING].forEach((b, i) => (b % 1 ? j("ride_skip", b, 0.11) : j((k + i) % 2 ? "ride_b" : "ride_a", b, b === 1 || b === 3 ? 0.27 : 0.22)));
    [1, 3].forEach((b) => j("hat_foot", b, 0.18));
    for (let b = 0; b < 4; b++) j("kick_feather", b, 0.09);
    [[2 + SWING], [1 + SWING, 3 + SWING], [], [SWING, 2]][k % 4].forEach((b) => j(k % 2 ? "comp_b" : "comp_a", b, 0.18));
    if (totalBars >= 4 && k === totalBars - 1) j("kick_bomb", 3 + SWING, 0.3);
    if (spec.metronome) for (let b = 0; b < 4; b++) click(b === 0, at(tb + b * beatMs), 0.5 * vc);
  }
  let beat = 0;
  spec.chords.forEach((c, ci) => {
    const t0 = beat * beatMs;
    if (rock) {
      // Rock bass: eighth notes, a figure of the chord's tones each bar (rockLine).
      rockLine(c, spec.chords[(ci + 1) % spec.chords.length].root, ci).forEach((m, e) => add(mix, bassSound(rate, m), at(t0 + e * 0.5 * beatMs), 0.3 * vb, len(beatMs * 0.42), rate));
    } else
      // Walking bass, one note per beat.
      walkOf(c, spec.chords[(ci + 1) % spec.chords.length].root, ci).forEach((m, b) => add(mix, bassSound(rate, m), at(t0 + b * beatMs), 0.3 * vb, len(beatMs * 0.92), rate));
    // The guitar (samples only): strummed low to high, each attack cut after its length.
    if (c.comp && samplesRate)
      c.hits.forEach(([a, hitLen]) => c.comp!.forEach((m, s) => mixNoteInto(mix, m, at(t0 + a * beatMs + s * STRUM_MS), (rock ? 0.32 : 0.55) * vg, len(hitLen * beatMs))));
    beat += c.beats;
  });
  return { mix, rate, barMs, guitarMixed: !!samplesRate, countInMs };
}

/**
 * A metronome added to a mixed sound (the pads of Notes guides and Modes): one click per beat, the 1 accented — in the
 * sound itself, so it cannot drift (E2).
 */
export function addMetronome(mix: Float32Array, rate: number, beatMs: number, volume: number) {
  const n = Math.floor((mix.length / rate) * 1000 / beatMs + 1e-6);
  for (let b = 0; b < n; b++) add(mix, clickSound(rate, b % 4 === 0), Math.round((b * beatMs * rate) / 1000), 0.35 * volume * mixLevels.click, Infinity, rate);
}

/** The same sound after `bars` bars of count-in clicks (E2): { mix, preMs }. */
export function withCountIn(mix: Float32Array, rate: number, beatMs: number, bars: number, volume: number): { mix: Float32Array; preMs: number } {
  const beats = Math.max(0, Math.round(bars)) * 4;
  if (!beats) return { mix, preMs: 0 };
  const preMs = beats * beatMs;
  const pre = Math.round((preMs * rate) / 1000);
  const out = new Float32Array(pre + mix.length);
  for (let b = 0; b < beats; b++) add(out, clickSound(rate, b % 4 === 0), Math.round((b * beatMs * rate) / 1000), 0.4 * volume * mixLevels.click, Infinity, rate);
  for (let i = 0; i < mix.length; i++) out[pre + i] += mix[i]; // added: the last click's tail stays
  return { mix: out, preMs };
}
