/**
 * The backing track of a groove (Rock, Jazz): the bass, the drums — read from the groove's pattern (patterns.ts, FS-77)
 * — and, on iOS / Android, the guitar comping (the samples) and the metronome, all mixed AHEAD into one sound: the
 * rhythm cannot drift. On the web the guitar is played live (no samples to mix).
 * Swing: the off-beat eighth falls where swingRatio() puts it at this tempo (a triplet up to 140 bpm).
 */
import { mixClick } from "@/src/audio/click";
import { mixNoteInto, pcmRate } from "@/src/audio/render";
import { decodeFloat } from "@/src/audio/pcmCodec";
import type { DrumName } from "@/src/audio/drums";
import { mixLevels } from "@/src/audio/mix";
import { applyTone, biquad, seeded, type Tone } from "@/src/audio/dsp";
import { kitHit, pluck, softPeaks, strum, type StrumNote } from "@/src/audio/band";
import { swingStrokes, type Stroke } from "@/src/audio/phrasing";
import { CLUB, LANES, PATTERNS, barOf, boogieLine, feelOf, gainOf, hitsOf, shuffleRiff, swingRatio, type DrumLane, type GrooveId, type GuitarHit, type Level, type Pattern } from "@/src/audio/patterns";

export type SwingChord = {
  root: number; // pc
  tones: number[]; // semitones above the root: 3rd, 5th, 7th (the walking bass)
  second?: number; // the scale's 2nd, in semitones (1 in phrygian / locrian); 2 when left out
  beats: number; // how long the chord lasts (the whole progression: whole bars of 4)
  hits: GuitarHit[]; // the guitar attacks: [start, length, level?] in beats from the chord's start (already swung: swingHits)
  comp: number[] | null; // the guitar chord (midis, low to high), or null
  strokes?: Stroke[]; // « Phrasé » (phrasing.ts): the jazz guitar's strokes, each with its own notes, instead of hits and comp
};
export type SwingSpec = {
  style?: "swing" | GrooveId; // the groove (patterns.ts); "swing" = "jazz"
  chords: SwingChord[];
  tempo: number; // quarter notes per minute
  metronome: boolean;
  volume: number;
  /** Bars of clicks before the first chord (E2): the count-in, in the same sound — it cannot drift. */
  countIn?: number;
  /** The guitar, softer or louder than its groove has it (a comping that strikes every beat: comping.ts). */
  guitarLevel?: number;
};

const WEB_RATE = 44100;
/** The recorded band's level in the mix (its samples keep the balance between them). */
const BAND = 1.35;

/** The beat (1 or 3: the 2 or the 4) a swung eighth of the walking bass leads to in this bar, or 0. */
export function skipAt(p: Pattern, bar: number): number {
  const rnd = seeded(bar * 104729 + 5);
  if (rnd() >= (p.skips ?? 0)) return 0;
  return rnd() < 0.5 ? 1 : 3;
}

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
/**
 * A note of the bass the app always had (Rock, Funk, Blues): three sine partials, a quick attack and a short decay. The
 * other grooves have a recorded double bass (band.ts).
 */
function bassSound(rate: number, midi: number): Float32Array {
  const key = `b${rate}:${midi}`;
  let s = cache.get(key);
  if (s) return s;
  const f0 = 440 * Math.pow(2, (midi - 69) / 12);
  const n = Math.round(1.2 * rate);
  const att = Math.round(0.006 * rate);
  s = new Float32Array(n);
  // The sine turns step by step, and gives its 2nd and 3rd harmonics: far lighter than three Math.sin a sample.
  const w = (2 * Math.PI * f0) / rate;
  const cw = Math.cos(w);
  const sw = Math.sin(w);
  const die = Math.exp(-1 / (0.32 * rate));
  let c = 1;
  let x = 0;
  let env = 1;
  for (let i = 0; i < n; i++) {
    if (i > att) env *= die;
    s[i] = (i < att ? i / att : env) * (x + 0.9 * x * c + 0.18 * x * (3 - 4 * x * x));
    const t = c * cw - x * sw;
    x = x * cw + c * sw;
    c = t;
  }
  cache.set(key, s);
  return s;
}
/** A short burst of noise (a muted guitar stroke), filtered. */
function noiseSound(rate: number, ms: number, decayMs: number, tone: Tone): Float32Array {
  const key = `n${rate}:${ms}:${decayMs}:${JSON.stringify(tone)}`;
  let s = cache.get(key);
  if (!s) {
    const rnd = seeded(ms * 31 + decayMs);
    const n = Math.round((ms * rate) / 1000);
    s = new Float32Array(n);
    for (let i = 0; i < n; i++) s[i] = (rnd() * 2 - 1) * Math.exp(-i / ((decayMs * rate) / 1000));
    applyTone(s, tone, rate);
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(s[i]));
    for (let i = 0; i < n; i++) s[i] /= peak || 1;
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
    const src = decodeFloat(D.DRUMS[name]);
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


/** A drum hit as played at this level: softer hits are also darker (a stick barely touching the head). */
function drumHit(rate: number, name: DrumName, level: Level): Float32Array {
  if (level === "x") return drumSound(rate, name);
  const key = `h${rate}:${name}:${level}`;
  let s = cache.get(key);
  if (!s) {
    s = biquad(drumSound(rate, name).slice(), "lp", level === "g" ? 3800 : 8000, 0.6, rate);
    cache.set(key, s);
  }
  return s;
}

/**
 * Adds a sound at `at`, cut after `len` samples with a 30 ms fade. `wrap`: what rings past the end goes on from that
 * sample (the start of the loop), so a cymbal is not cut where the loop starts again.
 */
function add(mix: Float32Array, src: Float32Array, at: number, gain: number, len = Infinity, rate = 44100, wrap?: number) {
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

/** A guitar note played live (web: no samples to mix): when (ms after the start of the sound), how long, how loud, its tone. */
export type LiveNote = { midi: number; at: number; len: number; gain: number; tone?: Tone };

/**
 * The whole progression, once (it loops seamlessly: the last approach note leads to the first chord). The drums and
 * the guitar's rhythm come from the groove's pattern (patterns.ts); the bass from its rule (walking, eighths, bossa,
 * funk). A human touch: each hit a few ms off the grid and a little louder or softer (the same each time: seeded),
 * each lane's feel (the jazz ride pushing, the funk sixteenths leaning back…), soft hits darker.
 */
export function renderSwing(spec: SwingSpec): { mix: Float32Array; rate: number; barMs: number; guitarMixed: boolean; countInMs: number; live: LiveNote[] } {
  const samplesRate = pcmRate();
  const rate = samplesRate || WEB_RATE;
  const beatMs = 60000 / spec.tempo;
  const id: GrooveId = !spec.style || spec.style === "swing" ? "jazz" : spec.style;
  const pat: Pattern = PATTERNS[id];
  const B = pat.beatsPerBar; // 3 in a waltz: the chords' beats are already counted in bars of 3 (groove.ts)
  const barMs = B * beatMs;
  const totalBeats = spec.chords.reduce((t, c) => t + c.beats, 0);
  const totalBars = Math.ceil(totalBeats / B - 1e-6);
  const countInMs = Math.max(0, spec.countIn ?? 0) * barMs;
  const len = (ms: number) => Math.round((ms * rate) / 1000); // a duration
  const at = (ms: number) => len(Math.max(0, ms + countInMs)); // a moment of the progression (after the count-in)
  const mix = new Float32Array(len(countInMs + totalBars * barMs));
  const v = spec.volume * mixLevels.drums; // the drums (Réglages › Audio › Mixage, E7)
  const vb = spec.volume * mixLevels.bass; // the bass
  const vg = spec.volume * mixLevels.guitar;
  const rnd = seeded(totalBeats * 1013 + Math.round(spec.tempo));
  const jitter = (ms: number) => ((rnd() + rnd() + rnd()) / 3 - 0.5) * 2 * ms; // ± ms, mostly small
  const human = (g: number, spread = 0.08) => g * (1 + (rnd() * 2 - 1) * spread);
  // A click: the same sound and level as everywhere (click.ts, FS-65).
  const click = (accent: boolean, pos: number) => mixClick(mix, rate, pos, accent, spec.volume);
  // The count-in: one click per beat, the 1 accented.
  for (let b = 0; b < Math.round(countInMs / beatMs); b++) click(b % B === 0, len(b * beatMs));
  // The drums (and the metronome), bar after bar: each lane of the pattern's bar, hit by hit.
  for (let k = 0; k < totalBars; k++) {
    const tb = k * barMs;
    const bar = barOf(pat, k, totalBars);
    (Object.keys(bar) as (keyof typeof bar)[]).forEach((lane) => {
      if (lane === "guitar" || lane === "bass") return;
      const L = LANES[lane as DrumLane];
      const club = pat.kit === "club" ? CLUB[lane as DrumLane] : undefined;
      hitsOf(pat, bar[lane], spec.tempo).forEach((h) => {
        const t = tb + h.beat * beatMs + feelOf(pat, lane, h.step) + jitter(3);
        const g = human(gainOf(pat, lane as DrumLane, h.level) * pat.drumGain * v);
        if (club) kitHit(mix, rate, club.sound(h.level), club.sound(h.level) === "kick" ? h.i : Math.floor(rnd() * 4), at(t), g * BAND, at(0));
        else add(mix, drumHit(rate, L.sound(h.level, k, h.i), h.level), at(t), g, Infinity, rate, at(0));
      });
    });
    if (spec.metronome) for (let b = 0; b < B; b++) click(b === 0, at(tb + b * beatMs));
  }
  // The bass and the guitar, chord after chord.
  const live: LiveNote[] = [];
  const club = pat.kit === "club"; // the recorded guitar: mixed everywhere, the web included
  const strums: StrumNote[] = []; // its chords, added at the end: each one is stopped before the next
  const plucks: { t: number; end: number; midi: number; gain: number }[] = []; // the double bass, likewise
  const tone = pat.guitarTone;
  let beat = 0;
  spec.chords.forEach((c, ci) => {
    const t0 = beat * beatMs;
    const next = spec.chords[(ci + 1) % spec.chords.length];
    const classic = pat.bassSound === "classic";
    const gb = classic ? 0.3 : club ? 1 : 1.1; // the double bass: as recorded for the mock-up
    const bass = (m: number, t: number, l: number, g: number) => {
      const t1 = t + feelOf(pat, "bass", 0) + jitter(3);
      if (classic) add(mix, bassSound(rate, m), at(t1), human(g * vb, 0.06), len(l), rate);
      else plucks.push({ t: t1, end: t + l, midi: m, gain: human(g, 0.07) });
    };
    if (pat.bass === "eighths")
      // Rock bass: eighth notes, a figure of the chord's tones each bar (rockLine).
      rockLine(c, next.root, ci).forEach((m, e) => bass(m, t0 + e * 0.5 * beatMs, beatMs * 0.42, gb));
    else if (pat.bass === "boogie") {
      // Blues: the boogie line in shuffled eighths (the « da » where the swing falls at this tempo).
      const r = swingRatio(spec.tempo);
      const line = boogieLine(c.tones, Math.round(c.beats * 2), next.root - c.root);
      const root = bassRoot(c.root);
      line.forEach((x, e) => {
        const b = Math.floor(e / 2) + (e % 2 ? r : 0);
        const gap = e % 2 ? 1 - r : r;
        bass(inRange(root + x), t0 + b * beatMs, beatMs * gap * 0.9, gb * (e % 2 ? 0.85 : 1));
      });
    } else if (pat.bass === "walking")
      // Walking bass, one note per beat, the 2 and the 4 a little stronger; now and then a swung eighth leads to them.
      walkOf(c, next.root, ci).forEach((m, b, line) => {
        const inBar = (beat + b) % B;
        bass(m, t0 + b * beatMs, beatMs * 1.02, gb * (B === 4 && inBar % 2 ? 1.24 : 1));
        if (skipAt(pat, Math.floor((beat + b) / B)) === inBar + 1 && b + 1 < line.length) bass(m, t0 + (b + swingRatio(spec.tempo)) * beatMs, beatMs * 0.35, gb * 0.62);
      });
    else laneBass(pat, c, next, beat, spec.tempo).forEach(({ at: b, midi, beats: l, level, step }) => {
      const t = t0 + b * beatMs + feelOf(pat, "bass", step) + jitter(3);
      const g = gb * (level === "x" ? 1.15 : level === "g" ? 0.55 : 1);
      // a dead note for "g"; the classic bass short (as in Rock), the upright held to the next note
      const l2 = level === "g" ? 0.12 : classic ? Math.min(l * 0.85, 0.42) : Math.min(l, 2) * 0.95;
      if (classic) add(mix, bassSound(rate, midi), at(t), human(g * vb, 0.06), len(l2 * beatMs), rate);
      else plucks.push({ t, end: t + l2 * beatMs, midi, gain: human(g, 0.07) });
    });
    // The guitar: strummed (down on the beats, up between: from the top, lighter, often missing the lowest string),
    // each attack cut after its length; a muted stroke ("g") is a dry click with a hint of the chord.
    if (club) {
      const strokes: Stroke[] = c.strokes
        ? swingStrokes(c.strokes, swingRatio(spec.tempo))
        : c.comp
          ? c.hits.map((h) => {
              const level: Level = h.length === 3 ? h[2] : "o";
              const gain = pat.guitarGain * (spec.guitarLevel ?? 1) * (level === "x" ? 1.2 : 1);
              return { at: h[0], len: h[1], touch: level === "g" ? "ghost" : h[1] > 0.75 ? "held" : "short", notes: c.comp!, gain: level === "g" ? gain * 0.22 : gain };
            })
          : [];
      strokes.forEach((s) => {
        const t = t0 + s.at * beatMs + feelOf(pat, "guitar", 0) + jitter(3);
        strums.push({ at: at(t), nextAt: 0, lenMs: s.len * beatMs, notes: s.notes, gain: human(s.gain, 0.08) * vg * BAND, touch: s.touch, soft: s.soft, spreadMs: pat.strumMs, nylon: pat.nylon });
      });
    } else if (c.comp && pat.riff) {
      // Blues: the riff on the two low strings (root + 5th / 6th / ♭7), one dyad per shuffled eighth, palm-muted.
      const r = swingRatio(spec.tempo);
      const low = 40 + ((c.root - 4 + 12) % 12); // E2 … D♯3
      for (let e = 0; e < Math.round(c.beats * 2); e++) {
        const a = Math.floor(e / 2) + (e % 2 ? r : 0);
        const step = Math.floor(e / 2) * pat.stepsPerBeat + (e % 2 ? 2 : 0);
        const tHit = t0 + a * beatMs + feelOf(pat, "guitar", step) + jitter(2);
        const ms = Math.min((e % 2 ? 1 - r : r) * 0.9, pat.guitarMax ?? 1) * beatMs;
        const g0 = pat.guitarGain * (e % 2 ? 0.8 : e % 4 === 0 ? 1.15 : 1);
        [low, low + shuffleRiff(e)].forEach((m, sIdx) => {
          const t = tHit + sIdx * pat.strumMs;
          const g = human(g0, 0.08);
          if (samplesRate) {
            const tmp = new Float32Array(len(ms) + len(60));
            mixNoteInto(tmp, m, 0, g * vg, len(ms));
            applyTone(tmp, tone, rate);
            add(mix, tmp, at(t), 1, Infinity, rate);
          } else live.push({ midi: m, at: countInMs + t, len: ms, gain: g / pat.guitarGain, tone });
        });
      }
    } else if (c.comp && pat.arp) {
      // Picked one note per step: the root on the 1 of the bar, then up and down the chord, each ringing ~2 steps.
      const notes = c.comp.slice().sort((x, y) => x - y);
      const order = [0, 2, 3, notes.length - 1, 3, 2].map((i) => Math.min(i, notes.length - 1));
      c.hits.forEach((h) => {
        const [a] = h;
        const level: Level = h.length === 3 ? h[2] : "o";
        const step = Math.round(a * pat.stepsPerBeat);
        const m = step % (pat.stepsPerBeat * B) === 0 ? notes[0] : notes[order[step % 6]];
        const t = t0 + a * beatMs + feelOf(pat, "guitar", step) + jitter(3);
        const g = human(pat.guitarGain * (level === "x" ? 1.25 : level === "g" ? 0.5 : 1), 0.1);
        const ms = (2.4 * beatMs) / pat.stepsPerBeat;
        if (samplesRate) {
          const tmp = new Float32Array(len(ms) + len(60));
          mixNoteInto(tmp, m, 0, g * vg, len(ms));
          applyTone(tmp, tone, rate);
          add(mix, tmp, at(t), 1, Infinity, rate);
        } else live.push({ midi: m, at: countInMs + t, len: ms, gain: g / pat.guitarGain, tone });
      });
    } else if (c.comp) {
      c.hits.forEach((h) => {
        const [a, hitLen] = h;
        const level: Level = h.length === 3 ? h[2] : "o";
        const stepOf = Math.round((a % 1) * pat.stepsPerBeat);
        const tHit = t0 + a * beatMs + feelOf(pat, "guitar", stepOf) + jitter(2);
        const up = (pat.id === "bossa" || pat.id === "funk") && a % 1 > 0.01; // rock and jazz: always down, as before
        let notes = up ? c.comp!.slice().reverse() : c.comp!.slice();
        if (up && notes.length >= 3 && rnd() < 0.6) notes = notes.slice(0, -1);
        const muted = level === "g";
        const g0 = pat.guitarGain * (level === "x" ? 1.2 : muted ? 0.45 : 1) * (up ? 0.85 : 1) * (spec.guitarLevel ?? 1);
        const ms = muted ? 28 : hitLen * beatMs;
        const nTone: Tone | undefined = muted ? { hp: 900, lp: 1500 } : tone;
        notes.forEach((m, sIdx) => {
          const t = tHit + sIdx * (muted ? 2 : pat.strumMs);
          const g = human(g0 * (1 - sIdx * 0.03), 0.08);
          if (samplesRate) {
            if (!nTone) mixNoteInto(mix, m, at(t), g * vg, len(ms));
            else {
              const tmp = new Float32Array(len(ms) + len(60));
              mixNoteInto(tmp, m, 0, g * vg, len(ms));
              applyTone(tmp, nTone, rate);
              add(mix, tmp, at(t), 1, Infinity, rate);
            }
          } else live.push({ midi: m, at: countInMs + t, len: ms, gain: g / pat.guitarGain, tone: nTone });
        });
        if (muted && pat.id === "funk") add(mix, noiseSound(rate, 30, 6, { hp: 1800, lp: 7000, peaks: [[3200, 6, 1.4]] }), at(tHit), human(0.18 * vg, 0.1), Infinity, rate);
      });
    }
    beat += c.beats;
  });
  const loop = at(0);
  strums.sort((a, b) => a.at - b.at);
  const played = new Map<number, number>();
  const take = (midi: number) => {
    const n = (played.get(midi) ?? -1) + 1;
    played.set(midi, n);
    return n;
  };
  strums.forEach((s, i) => strum(mix, rate, { ...s, nextAt: strums[i + 1]?.at ?? mix.length + strums[0].at - loop }, rnd, take, loop));
  plucks.sort((a, b) => a.t - b.t);
  plucks.forEach((p, i) => {
    const next = i + 1 < plucks.length ? plucks[i + 1].t + 8 : p.end; // held into the next note, never over it
    pluck(mix, rate, "bass", p.midi, { at: at(p.t), end: at(Math.min(p.end, next)), tau: 0.015, gain: p.gain * vb * BAND, firm: p.gain > 1.1, take: i, wrap: loop });
  });
  if (club || plucks.length) softPeaks(mix);
  return { mix, rate, barMs, guitarMixed: club || !!samplesRate, countInMs, live };
}

/**
 * The bass of a chord from the pattern's bass lane (bossa, funk): its rhythm bar after bar from the chord's start, its
 * notes by rule — bossa: the root, the root or the 5th on the « and » of 2, the 5th on the 3 and the « and » of 4 ·
 * funk: the root, the octave, the 3rd, 4th, 5th and 7th leading back to the 1 · ballad (12/8): the root, the 5th, the
 * octave, the 5th, then a half step into the next root.
 */
function laneBass(p: Pattern, c: SwingChord, next: SwingChord, startBeat: number, tempo: number): { at: number; midi: number; beats: number; level: Level; step: number }[] {
  const [third = 4, fifth = 7, seventh = 10] = c.tones;
  const funk = p.bass === "funk";
  const root = funk ? 33 + ((c.root - 9 + 12) % 12) : bassRoot(c.root); // funk: A1 … G♯2, a little higher
  const nextRoot = funk ? 33 + ((next.root - 9 + 12) % 12) : bassRoot(next.root);
  const B = p.beatsPerBar;
  const first = Math.floor(startBeat / B);
  const hits: { at: number; level: Level; step: number }[] = [];
  for (let j = 0; j * B < c.beats; j++)
    hitsOf(p, p.bars[(first + j) % p.bars.length].bass, tempo).forEach((h) => j * B + h.beat < c.beats && hits.push({ at: j * B + h.beat, level: h.level, step: h.step }));
  return hits.map((h, i) => {
    const pos = h.at % B;
    const last = i === hits.length - 1;
    let midi: number;
    if (funk) {
      const fig: Record<number, number> = { 3: 12, 10: third, 11: fifth - 2, 14: fifth, 15: seventh };
      midi = root + (fig[h.step % 16] ?? 0);
    } else if (p.bass === "ballad") {
      if (last && c.beats - h.at <= 1 && nextRoot !== root) midi = nextRoot > root ? nextRoot - 1 : nextRoot + 1;
      else midi = root + (({ 5: fifth, 6: 12, 9: fifth } as Record<number, number>)[h.step % 12] ?? 0);
    } else {
      // Bossa: the root, held; the « and » of 2, the root or the 5th; then the 5th, up to the next bar.
      const five = inRange(root + fifth - 12);
      midi = pos < 1.5 ? root : pos < 2 ? ((first + Math.floor(h.at / B)) % 3 === 2 ? five : root) : five;
    }
    const end = i + 1 < hits.length ? hits[i + 1].at : c.beats;
    return { at: h.at, midi: inRange(midi), beats: end - h.at, level: h.level, step: h.step };
  });
}

/**
 * A metronome added to a mixed sound (the pads of Notes guides and Modes): one click per beat, the 1 accented — in the
 * sound itself, so it cannot drift (E2).
 */
export function addMetronome(mix: Float32Array, rate: number, beatMs: number, volume: number) {
  const n = Math.floor((mix.length / rate) * 1000 / beatMs + 1e-6);
  for (let b = 0; b < n; b++) mixClick(mix, rate, Math.round((b * beatMs * rate) / 1000), b % 4 === 0, volume); // click.ts (FS-65)
}

/** The same sound after `bars` bars of count-in clicks (E2): { mix, preMs }. */
export function withCountIn(mix: Float32Array, rate: number, beatMs: number, bars: number, volume: number): { mix: Float32Array; preMs: number } {
  const beats = Math.max(0, Math.round(bars)) * 4;
  if (!beats) return { mix, preMs: 0 };
  const preMs = beats * beatMs;
  const pre = Math.round((preMs * rate) / 1000);
  const out = new Float32Array(pre + mix.length);
  for (let b = 0; b < beats; b++) mixClick(out, rate, Math.round((b * beatMs * rate) / 1000), b % 4 === 0, volume);
  for (let i = 0; i < mix.length; i++) out[pre + i] += mix[i]; // added: the last click's tail stays
  return { mix: out, preMs };
}
