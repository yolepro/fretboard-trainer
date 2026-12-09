/**
 * A swing backing track (S’exercer › Shell voicings): a walking bass, the ride cymbal (« ding, ding-da ding »), the
 * hi-hat on 2 and 4 — synthesized — and, on iOS / Android, the guitar comping (the samples) and the metronome, all
 * mixed AHEAD into one sound: the rhythm cannot drift. On the web the guitar is played live (no samples to mix).
 * Swing: the off-beat eighth falls on the last third of the beat.
 */
import { mixClickInto, mixNoteInto, pcmRate } from "@/src/audio/render";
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
  style?: "swing" | "rock"; // rock: straight eighths — root bass in eighths, kick 1 and 3, snare 2 and 4, closed hi-hat
  chords: SwingChord[];
  tempo: number; // quarter notes per minute
  metronome: boolean;
  volume: number;
  /** Bars of clicks before the first chord (E2): the count-in, in the same sound — it cannot drift. */
  countIn?: number;
};

const WEB_RATE = 22050;
const SWING = 2 / 3;
const STRUM_MS = 18;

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
function noise(n: number, seed: number) {
  const out = new Float32Array(n);
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    out[i] = (s / 0x7fffffff) * 2 - 1;
  }
  return out;
}
const RIDE_PARTIALS = [3150, 3890, 4730, 5410, 6020, 6870];
function rideSound(rate: number): Float32Array {
  const key = `r${rate}`;
  let s = cache.get(key);
  if (!s) {
    const len = Math.round(0.55 * rate);
    const nz = noise(len + 1, 12345);
    s = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const env = Math.exp(-t / 0.16) * 0.7 + Math.exp(-t / 0.02) * 0.3;
      let metal = 0;
      for (let k = 0; k < RIDE_PARTIALS.length; k++) if (RIDE_PARTIALS[k] < rate / 2) metal += Math.sin(2 * Math.PI * RIDE_PARTIALS[k] * t + k);
      s[i] = env * (0.12 * metal + 0.5 * (nz[i + 1] - nz[i])); // metallic partials + high-passed noise (the « sizzle »)
    }
    cache.set(key, s);
  }
  return s;
}
function hatSound(rate: number): Float32Array {
  const key = `h${rate}`;
  let s = cache.get(key);
  if (!s) {
    const len = Math.round(0.045 * rate);
    const nz = noise(len + 1, 777);
    s = new Float32Array(len);
    for (let i = 0; i < len; i++) s[i] = Math.exp(-i / (0.012 * rate)) * (nz[i + 1] - nz[i]);
    cache.set(key, s);
  }
  return s;
}
function kickSound(rate: number): Float32Array {
  const key = `k${rate}`;
  let s = cache.get(key);
  if (!s) {
    const len = Math.round(0.35 * rate);
    s = new Float32Array(len);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      ph += (2 * Math.PI * (45 + 85 * Math.exp(-t / 0.03))) / rate; // 130 → 45 Hz: the « thump »
      s[i] = Math.exp(-t / 0.13) * Math.sin(ph);
    }
    cache.set(key, s);
  }
  return s;
}
function snareSound(rate: number): Float32Array {
  const key = `s${rate}`;
  let s = cache.get(key);
  if (!s) {
    const len = Math.round(0.25 * rate);
    const nz = noise(len + 1, 4242);
    s = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      s[i] = 0.55 * Math.exp(-t / 0.07) * (nz[i + 1] - 0.6 * nz[i]) + 0.45 * Math.exp(-t / 0.05) * Math.sin(2 * Math.PI * 190 * t);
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

/** Adds a sound at `at`, cut after `len` samples with a 30 ms fade. */
function add(mix: Float32Array, src: Float32Array, at: number, gain: number, len = Infinity, rate = 22050) {
  const fade = Math.round(0.03 * rate);
  const end = Math.min(src.length, len + fade);
  for (let i = 0; i < end && at + i < mix.length; i++) mix[at + i] += gain * src[i] * (i > len ? 1 - (i - len) / fade : 1);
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
  const v = spec.volume * mixLevels.band; // bass and drums (Réglages › Audio › Mixage, E7)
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
      // Kick on 1, 3 and the « and » of 3; snare on 2 and 4; closed hi-hat on every eighth (the beats louder).
      [0, 2, 2.5].forEach((b) => add(mix, kickSound(rate), at(tb + b * beatMs), 0.55 * v));
      [1, 3].forEach((b) => add(mix, snareSound(rate), at(tb + b * beatMs), 0.32 * v));
      for (let e = 0; e < 8; e++) add(mix, hatSound(rate), at(tb + e * 0.5 * beatMs), (e % 2 ? 0.07 : 0.11) * v);
      if (spec.metronome) for (let b = 0; b < 4; b++) click(b === 0, at(tb + b * beatMs), 0.5 * vc);
      continue;
    }
    // Ride: ding (1), ding-da (2, and), ding (3), ding-da (4, and); hi-hat on 2 and 4.
    [0, 1, 1 + SWING, 2, 3, 3 + SWING].forEach((b) => add(mix, rideSound(rate), at(tb + b * beatMs), (b % 1 ? 0.045 : 0.07) * v));
    [1, 3].forEach((b) => add(mix, hatSound(rate), at(tb + b * beatMs), 0.12 * v));
    if (spec.metronome) for (let b = 0; b < 4; b++) click(b === 0, at(tb + b * beatMs), 0.5 * vc);
  }
  let beat = 0;
  spec.chords.forEach((c, ci) => {
    const t0 = beat * beatMs;
    if (rock) {
      // Rock bass: the root in eighth notes.
      for (let e = 0; e < c.beats * 2; e++) add(mix, bassSound(rate, bassRoot(c.root)), at(t0 + e * 0.5 * beatMs), 0.3 * v, len(beatMs * 0.42), rate);
    } else
      // Walking bass, one note per beat.
      walkOf(c, spec.chords[(ci + 1) % spec.chords.length].root, ci).forEach((m, b) => add(mix, bassSound(rate, m), at(t0 + b * beatMs), 0.3 * v, len(beatMs * 0.92), rate));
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
