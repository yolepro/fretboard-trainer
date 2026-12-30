/**
 * iOS and Android: a sequence (count-in, notes, metronome) is mixed AHEAD OF TIME into one sound file, then played by a
 * single player. The rhythm then depends on nothing but the audio hardware: a busy JavaScript thread (drawing the
 * neck and the score, Expo Go's development mode…) can delay the highlighting, never the sound.
 *
 * Same time grid as runSequence (sequencer.ts), so the screen and the sound stay together.
 */
import { clickSound, mixClick } from "@/src/audio/click";
import { Platform } from "react-native";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";

import { initAudio } from "@/src/audio/sampler";
import { mixLevels } from "@/src/audio/mix";
import { runNow, sharedJobs, type Work } from "@/src/audio/slices";

export const renderedPlayback = Platform.OS !== "web";

/**
 * Where the mixed sound goes. iOS: a file in the cache (its player does not read data URIs). Android: a data URI
 * (no file needed). expo-file-system comes with Expo; if it cannot be loaded, the data URI is tried.
 */
type FsFile = { uri: string; exists: boolean; create: (o?: { overwrite?: boolean }) => void; write: (b: Uint8Array) => void; delete: () => void };
let fsApi: { File: new (...parts: unknown[]) => FsFile; Paths: { cache: unknown } } | null | undefined;
function fileApi() {
  if (fsApi === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const m = require("expo-file-system");
      fsApi = m?.File && m?.Paths ? m : null;
    } catch {
      fsApi = null;
    }
  }
  return fsApi;
}
let fileSeq = 0;
function* toUri(bytes: Uint8Array): Work<{ uri: string; file?: FsFile }> {
  if (Platform.OS === "ios") {
    const api = fileApi();
    if (api) {
      try {
        const f = new api.File(api.Paths.cache, `fretstudio-seq-${Date.now()}-${fileSeq++}.wav`);
        f.create({ overwrite: true });
        f.write(bytes);
        return { uri: f.uri, file: f };
      } catch {
        // fall through to the data URI
      }
    }
  }
  return { uri: `data:audio/wav;base64,${yield* encodeBase64(bytes)}` };
}

export type RenderSpec = {
  midis: number[]; // the notes, in order
  noteMs: number;
  beatMs: number;
  beats: number; // count-in beats
  firstBeat: number; // index of the first count-in click (0 = accented): “3, 4” count-ins start at 2
  loop: boolean;
  volume: number;
  /** Metronome during the notes: clicks per bar (0 = accented), or null. */
  metronome: { barPulses: number; volume: number } | null;
  /** Start at this note (a resume, on a beat): the first pass plays from it, the loop then plays whole passes. */
  from?: number;
};

type Pcm = { rate: number; notes: Record<number, string> };
let pcm: Pcm | null = null;
function samples(): Pcm {
  if (!pcm) {
    // Loaded on first use only (3 MB of samples): app start is not slowed down.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const P = require("@/src/audio/pcm") as typeof import("@/src/audio/pcm");
    pcm = { rate: P.PCM_RATE, notes: P.NOTES };
  }
  return pcm;
}

// ---- base64 <-> bytes (no dependency, fast enough for a few MB) ----
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LOOKUP = new Uint8Array(128);
for (let i = 0; i < B64.length; i++) LOOKUP[B64.charCodeAt(i)] = i;

export function decodeInt16(b64: string): Float32Array {
  const len = b64.length;
  let pad = 0;
  if (b64[len - 1] === "=") pad++;
  if (b64[len - 2] === "=") pad++;
  const bytes = new Uint8Array((len * 3) / 4 - pad);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const a = LOOKUP[b64.charCodeAt(i)];
    const b = LOOKUP[b64.charCodeAt(i + 1)];
    const c = LOOKUP[b64.charCodeAt(i + 2)];
    const d = LOOKUP[b64.charCodeAt(i + 3)];
    bytes[p++] = (a << 2) | (b >> 4);
    if (p < bytes.length) bytes[p++] = ((b & 15) << 4) | (c >> 2);
    if (p < bytes.length) bytes[p++] = ((c & 3) << 6) | d;
  }
  const view = new DataView(bytes.buffer);
  const out = new Float32Array(bytes.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / 32768;
  return out;
}

function* encodeBase64(bytes: Uint8Array): Work<string> {
  const parts: string[] = [];
  let chunk = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    chunk +=
      B64[a >> 2] +
      B64[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "=") +
      (i + 2 < bytes.length ? B64[c & 63] : "=");
    if (chunk.length >= 16384) {
      parts.push(chunk);
      chunk = "";
      yield;
    }
  }
  parts.push(chunk);
  return parts.join("");
}

const decoded = new Map<string, Float32Array>();
function sample(key: string, b64: string) {
  let s = decoded.get(key);
  if (!s) {
    s = decodeInt16(b64);
    decoded.set(key, s);
  }
  return s;
}

const MIN = 40;
const MAX = 74;
/** The sample and playback rate for a note (same as the live sampler). */
function noteSample(midi: number): { s: Float32Array; rate: number } | null {
  const P = samples();
  let base = midi;
  let rate = 1;
  if (midi > MAX) {
    base = midi - 12 >= MIN && midi - 12 <= MAX ? midi - 12 : MAX;
    rate = Math.pow(2, (midi - base) / 12);
  } else if (midi < MIN) {
    base = MIN;
    rate = Math.pow(2, (midi - MIN) / 12);
  }
  const b64 = P.notes[base];
  return b64 ? { s: sample(`n${base}`, b64), rate } : null;
}

/** Adds a sound into the mix at `at` (samples), for at most `maxLen` samples, with a short fade at the cut. */
function mixIn(mix: Float32Array, src: Float32Array, at: number, gain: number, rate = 1, maxLen = Infinity) {
  if (rate === 1 && at >= 0) {
    // Most notes: no pitch change. The part before the release is a plain sum.
    const plain = Math.min(src.length, maxLen === Infinity ? Infinity : Math.floor(maxLen) + 1, mix.length - at);
    for (let i = 0, t = at; i < plain; i++, t++) mix[t] += src[i] * gain;
    if (maxLen === Infinity) return;
    const fade = 0.06 * samples().rate;
    const end = Math.min(src.length, Math.floor(maxLen + fade), mix.length - at);
    for (let i = plain; i < end; i++) mix[at + i] += src[i] * gain * (1 - (i - maxLen) / fade);
    return;
  }
  const fade = 0.06 * samples().rate; // 60 ms release when the next note cuts this one
  const len = Math.min(Math.floor(src.length / rate), maxLen === Infinity ? Infinity : Math.floor(maxLen + fade));
  for (let i = 0; i < len; i++) {
    const t = at + i;
    if (t < 0) continue;
    if (t >= mix.length) break;
    const x = i * rate;
    const k = Math.floor(x);
    const v = rate === 1 ? src[k] : src[k] + (src[Math.min(k + 1, src.length - 1)] - src[k]) * (x - k);
    const env = maxLen !== Infinity && i > maxLen ? 1 - (i - maxLen) / fade : 1;
    mix[t] += v * gain * env;
  }
}

/** For other mixes (the swing backing, backing.ts): the samples' rate, or 0 when there are none (web). */
export function pcmRate(): number {
  const P = samples();
  return P.notes[MIN] ? P.rate : 0;
}
/** Adds a guitar note at `at` (samples), cut after `maxLen` samples with a short fade. */
export function mixNoteInto(mix: Float32Array, midi: number, at: number, gain: number, maxLen = Infinity) {
  const ns = noteSample(midi);
  if (ns) mixIn(mix, ns.s, at, gain, ns.rate, maxLen);
}

/** Length of the loop: whole beats (as runSequence). */
export const cycleMsOf = (s: RenderSpec) => Math.max(1, Math.ceil((s.midis.length * s.noteMs) / s.beatMs - 1e-6)) * s.beatMs;

type Rendered = {
  uri: string;
  file?: FsFile;
  countInMs: number;
  cycleMs: number;
  durationMs: number;
  offMs: number;
  /** Looping: the file without its count-in — two more players take turns with it, with no gap (see playRendered). */
  body?: { uri: string; remove: () => void };
  /** Looping without `body`: where the file goes back to at its end. */
  loopBackMs: number;
};
const cache = new Map<string, Rendered>();
const keyOf = (s: RenderSpec) =>
  JSON.stringify([s.midis, Math.round(s.noteMs), Math.round(s.beatMs), s.beats, s.firstBeat, s.loop, s.volume, s.metronome, s.from ?? 0, mixLevels, clickSound()]);

// A long loop is mixed once per pass: two passes would only double the wait and the memory (`body` makes the loop).
const LONG_PASS_MS = 20000;

/** Mixes the sequence into a WAV, in steps (see slices.ts). */
function* mixSequence(spec: RenderSpec): Work<Rendered | null> {
  const P = samples();
  if (!P.notes[MIN]) return null; // no samples on this platform
  const rate = P.rate;
  const ms = (t: number) => Math.round((t * rate) / 1000);
  const countInMs = spec.beats * spec.beatMs;
  const cycleMs = cycleMsOf(spec);
  // Looping: several passes in the file (the player jumps back after the count-in when it reaches the end).
  const passes = !spec.loop || (cycleMs >= LONG_PASS_MS && !spec.from) ? 1 : Math.max(2, Math.ceil(30000 / cycleMs));
  const tail = 1600;
  const from = Math.max(0, Math.min(spec.midis.length - 1, spec.from ?? 0));
  const offMs = from * spec.noteMs; // the part of the first pass skipped (a whole number of beats)
  const durationMs = countInMs + passes * cycleMs - offMs + (spec.loop ? 0 : tail);
  const mix = new Float32Array(ms(durationMs));

  // The levels of Réglages › Audio › Mixage (E7): the notes are the guitar, the count-in and the metronome the clicks.
  for (let b = 0; b < spec.beats; b++) mixClick(mix, rate, ms(b * spec.beatMs), spec.firstBeat + b === 0, spec.volume); // the clicks: click.ts (FS-65)
  const n = spec.midis.length;
  for (let p = 0; p < passes; p++) {
    for (let i = p === 0 ? from : 0; i < n; i++) {
      const ns = noteSample(spec.midis[i]);
      if (!ns) continue;
      const at = countInMs + p * cycleMs + i * spec.noteMs - offMs;
      const last = !spec.loop && p === passes - 1 && i === n - 1;
      // Monophonic like the live sampler: a note rings until the next one starts.
      const nextAt = i < n - 1 ? at + spec.noteMs : countInMs + (p + 1) * cycleMs - offMs;
      mixIn(mix, ns.s, ms(at), spec.volume * mixLevels.guitar, ns.rate, last ? Infinity : ms(nextAt - at));
      yield;
    }
  }
  if (spec.metronome) {
    // The accent follows the pass: it falls again on the pass's first beat when the loop starts again (a pass that
    // ends mid-bar does not shift it), and a resume goes on with the beat it falls on.
    const cycleBeats = Math.round(cycleMs / spec.beatMs);
    const fromBeat = Math.round(offMs / spec.beatMs);
    const clicks = Math.round((passes * cycleMs - offMs) / spec.beatMs);
    for (let k = 0; k < clicks; k++) {
      const inPass = (k + fromBeat) % cycleBeats;
      mixClick(mix, rate, ms(countInMs + k * spec.beatMs), inPass % spec.metronome.barPulses === 0, spec.metronome.volume);
      if (k % 16 === 15) yield;
    }
  }

  const bytes = yield* wavBytes(mix, rate);
  let cut: Uint8Array | null = null;
  if (spec.loop) {
    // The same samples without the count-in: cut out of the WAV just made, not mixed again.
    const start = 44 + ms(countInMs) * 2;
    cut = new Uint8Array(44 + bytes.length - start);
    wavHeader(cut, rate);
    cut.set(bytes.subarray(start), 44);
  }
  yield; // last point where the work may be dropped (iOS): from here the files are written and kept
  const out: Rendered = { ...(yield* toUri(bytes)), countInMs, cycleMs, durationMs, offMs, loopBackMs: passes > 1 ? countInMs + cycleMs - offMs : countInMs };
  if (cut) {
    try {
      out.body = removable(yield* toUri(cut));
    } catch {
      // the loop goes back by a seek (a short gap)
    }
  }
  return out;
}

const jobs = sharedJobs<Rendered | null>();
/** Puts a mix away: the same sequence is mixed only once. */
function keep(key: string, out: Rendered | null) {
  if (!out || cache.get(key) === out) return;
  if (cache.size > 12) {
    // Oldest mix out (and its file, iOS).
    const oldKey = cache.keys().next().value as string;
    try {
      cache.get(oldKey)?.file?.delete();
      cache.get(oldKey)?.body?.remove();
    } catch {
      // ignore
    }
    cache.delete(oldKey);
  }
  cache.set(key, out);
}

/** The mix of this sequence, all at once. */
export function renderSequence(spec: RenderSpec): Rendered | null {
  const key = keyOf(spec);
  const hit = cache.get(key);
  if (hit) return hit;
  const out = runNow(mixSequence(spec));
  keep(key, out);
  return out;
}

/** The mix of this sequence, made in slices so that the app goes on answering. `drop()` when it is no longer needed. */
export function renderAhead(spec: RenderSpec, fresh = false): { result: Promise<Rendered | null>; drop: () => void } {
  const key = keyOf(spec);
  const hit = fresh ? undefined : cache.get(key); // `fresh`: tests
  if (hit) return { result: Promise.resolve(hit), drop: () => undefined };
  return jobs(key, () => mixSequence(spec), (out) => keep(key, out));
}

/**
 * A mono float mix as a playable 16-bit WAV: a file (iOS) or a data URI (Android). Used by the synth pads (pad.ts).
 * `remove()` deletes the file.
 */
export function wavUri(mix: Float32Array, rate: number): { uri: string; remove: () => void } {
  return removable(runNow(toUri(runNow(wavBytes(mix, rate)))));
}
const removable = (out: { uri: string; file?: FsFile }) => ({
  uri: out.uri,
  remove: () => {
    try {
      out.file?.delete();
    } catch {
      // ignore
    }
  },
});

/** The 44-byte header of a mono 16-bit WAV filling `bytes`. */
function wavHeader(bytes: Uint8Array, rate: number) {
  const v = new DataView(bytes.buffer);
  const data = bytes.length - 44;
  const str = (o: number, t: string) => {
    for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i));
  };
  str(0, "RIFF");
  v.setUint32(4, 36 + data, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, data, true);
}
/** A mono float mix as a 16-bit WAV (phones are little-endian, as WAV). */
function* wavBytes(mix: Float32Array, rate: number): Work<Uint8Array> {
  const bytes = new Uint8Array(44 + mix.length * 2);
  wavHeader(bytes, rate);
  const pcm16 = new Int16Array(bytes.buffer, 44);
  for (let from = 0; from < mix.length; from += 16384) {
    const to = Math.min(mix.length, from + 16384);
    for (let i = from; i < to; i++) {
      const x = mix[i] > 1 ? 1 : mix[i] < -1 ? -1 : mix[i];
      pcm16[i] = x < 0 ? x * 32768 : x * 32767;
    }
    yield;
  }
  return bytes;
}

/** Mixes it ahead, so pressing Play starts at once (“charger en avance”). Returns « no longer needed » (a setting changed). */
export function prerender(spec: RenderSpec): () => void {
  if (!renderedPlayback || !spec.midis.length) return () => undefined;
  return renderAhead(spec).drop;
}

let current: (() => void) | null = null; // the mixed sequence playing (or still ringing), stopped by the next one

/** What the screen shows while the sound plays: the count-in beat, the note, the end. */
export type RenderView = {
  onBeat: (beat: number) => void; // count-in beat index (0 = first click of the count-in)
  onNote: (index: number) => void;
  onEnd: () => void; // last note over (non-looping)
  cancelled?: () => boolean; // stopped while the sound was still being mixed: nothing starts
};

/**
 * Plays a mixed sequence and drives the screen FROM THE SOUND: each frame, the position in the file gives the beat
 * or the note to highlight. A late frame never queues up: the highlight jumps straight to the note being heard.
 * The player's own position (status updates) anchors the clock — the earliest-looking report is the most accurate,
 * since a report can only arrive late. Resolves with a stop function, or null when the file could not be loaded
 * (the caller falls back to the live sampler).
 */
/**
 * `chain` (non-looping: the speed trainer): pass k (1, 2…) is `chain.next(k)` — the same notes, faster. It is mixed
 * and loaded while the pass before plays, and started right when that one ends (no gap); `onPass(k)` tells the screen.
 * When `next` gives null (the top tempo), the playback ends as usual.
 */
export type RenderChain = { next: (k: number) => RenderSpec | null; onPass: (k: number) => void };

export async function playRendered(spec: RenderSpec, view: RenderView, startMs = 0, chain?: RenderChain): Promise<{ stop: () => void } | null> {
  if (!renderedPlayback) return null;
  initAudio();
  current?.();
  current = null;
  // Already mixed, or being mixed: the app answers meanwhile.
  const ahead = renderAhead(spec);
  const r = await ahead.result;
  ahead.drop();
  if (!r || view.cancelled?.()) return null;
  let player: AudioPlayer;
  try {
    player = createAudioPlayer({ uri: r.uri });
  } catch {
    return null;
  }
  // Wait until it is loaded (a data URI loads in a few ms; give up after 2 s).
  const w0 = Date.now();
  while (!player.isLoaded && Date.now() - w0 < 2000) await new Promise((res) => setTimeout(res, 15));
  if (!player.isLoaded) {
    try {
      player.remove();
    } catch {
      // ignore
    }
    return null;
  }

  // The pass being played (the speed trainer's chain changes it: tempo, file).
  let cur = spec;
  let { countInMs, cycleMs, offMs } = r;
  let n = spec.midis.length;
  let notesEndMs = countInMs + n * spec.noteMs - offMs; // non-looping: the screen stops after the last note's length
  let chainWaiting = false; // the next pass is being prepared: the end of this one is not the end
  // Looping: the file ends after whole passes — back to the start of the 2nd pass (the 1st may be a resume's rest).
  const loopBackMs = r.loopBackMs;
  // File time (ms) = Date.now() - anchor. Before the player reports its position: a guess of its start latency.
  const START_LATENCY_GUESS = 60;
  // The screen is drawn a little after it is asked (React render + the next frame), and the sound leaves the speaker a
  // little after the player's position says it plays: the highlight is computed this much AHEAD, so it shows when the
  // note is heard instead of after it.
  const DISPLAY_LEAD_MS = 90;
  let anchor = Date.now() + START_LATENCY_GUESS;
  let measured = false;
  let stopped = false;
  let lastShown = ""; // what is on screen (“b2”, “n5”), to update it only when it changes
  let raf: ReturnType<typeof requestAnimationFrame> | null = null;

  const frame = () => {
    if (stopped) return;
    const f = (secondOn ? countInMs + Date.now() - secondAnchor : Date.now() - anchor) + DISPLAY_LEAD_MS;
    if (f >= 0) {
      if (f < countInMs) {
        const b = Math.min(cur.beats - 1, Math.floor(f / cur.beatMs));
        if (lastShown !== `b${b}`) {
          lastShown = `b${b}`;
          view.onBeat(b);
        }
      } else if (!cur.loop && f >= notesEndMs) {
        if (chainWaiting) {
          raf = requestAnimationFrame(frame); // the next pass starts in a moment
          return;
        }
        stopView();
        view.onEnd();
        return;
      } else {
        const inCycle = (f - countInMs + offMs) % cycleMs;
        const i = Math.floor(inCycle / cur.noteMs);
        if (i < n && lastShown !== `n${i}`) {
          lastShown = `n${i}`;
          view.onNote(i);
        }
      }
    }
    raf = requestAnimationFrame(frame);
  };
  const stopView = () => {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
  };

  // Looping (iPhone): a seek back at the end of the file leaves a short gap. So two more players hold the file
  // without its count-in (r.body), loaded while the first plays; each is started just before the one playing ends
  // (as the backing, pad.ts), and they take turns. From the first switch on, the screen follows the one playing:
  // file time = count-in + its position.
  const bodies: AudioPlayer[] = [];
  let secondOn = false; // a body player is playing
  let secondAnchor = 0;
  let secondMeasured = false;
  let switchTimer: ReturnType<typeof setTimeout> | null = null;
  const armSecond = async () => {
    if (!spec.loop || !r?.body) return;
    const bodyUri = r.body.uri;
    const fileMs = r.durationMs;
    const bodyMs = r.durationMs - r.countInMs;
    let turn = -1; // -1: the first player (with the count-in); then 0, 1, 0…
    for (let k = 0; k < 2; k++) {
      let b: AudioPlayer;
      try {
        b = createAudioPlayer({ uri: bodyUri });
      } catch {
        return;
      }
      bodies.push(b);
      const t0 = Date.now();
      while (!b.isLoaded && Date.now() - t0 < 3000) await new Promise((res) => setTimeout(res, 20));
      if (stopped || !b.isLoaded) return;
      b.volume = 1;
      b.addListener("playbackStatusUpdate", (st) => {
        if (stopped || bodies[turn] !== b || !secondOn || !st.playing || !(st.currentTime > 0)) return;
        const a = Date.now() - st.currentTime * 1000;
        if (!secondMeasured || a < secondAnchor) secondAnchor = a;
        secondMeasured = true;
      });
    }
    const LEAD = 40; // a player's start latency
    const playingNow = () => (turn < 0 ? player : bodies[turn]);
    const aim = () => {
      if (stopped) return;
      const cur = playingNow();
      const len = turn < 0 ? fileMs : bodyMs;
      const pos = (cur.currentTime ?? 0) * 1000;
      const since = turn < 0 ? Date.now() - anchor : Date.now() - secondAnchor;
      const left = len - (pos > 0 ? pos : since);
      if (left > 600) {
        switchTimer = setTimeout(aim, left - 500);
        return;
      }
      switchTimer = setTimeout(() => {
        if (stopped) return;
        const next = (turn + 1) % 2;
        const nxt = bodies[next];
        nxt.play();
        const prev = cur;
        turn = next;
        secondOn = true;
        secondAnchor = Date.now() + LEAD;
        secondMeasured = false;
        // The one that ended: stopped, and rewound to play again later.
        setTimeout(() => {
          try {
            prev.pause();
            if (prev !== player) prev.seekTo(0);
          } catch {
            // ignore
          }
        }, LEAD + 150);
        switchTimer = setTimeout(aim, 1000);
      }, Math.max(0, left - LEAD));
    };
    aim();
  };

  const listen = (p: AudioPlayer) =>
    p.addListener("playbackStatusUpdate", (s) => {
      if (stopped || secondOn || p !== player) return; // a pass already handed over to the next one: ignored
      if (s.didJustFinish) {
        if (cur.loop) {
          // Back to the first note (the count-in is only played once); the clock is re-anchored on the new reports.
          anchor = Date.now() + START_LATENCY_GUESS - loopBackMs;
          measured = false;
          Promise.resolve(player.seekTo(loopBackMs / 1000))
            .then(() => player.play())
            .catch(() => {});
        } else if (!chainWaiting) stopSound();
        return;
      }
      if (!s.playing || !(s.currentTime > 0)) return;
      const a = Date.now() - s.currentTime * 1000;
      // A report can only be late: the earliest anchor seen is the right one (the first report replaces the guess).
      if (!measured || a < anchor) anchor = a;
      measured = true;
    });
  const subs = [listen(player)];

  // The speed trainer: the next pass, faster, ready before this one ends and started on its last beat's end.
  const prepNext = (k: number) => {
    if (!chain || cur.loop) return;
    const nextSpec = chain.next(k);
    if (!nextSpec) return;
    chainWaiting = true;
    const giveUp = () => {
      chainWaiting = false;
    };
    // A moment after the start.
    setTimeout(async () => {
      if (stopped) return;
      let r2: Rendered | null = null;
      const next = renderAhead(nextSpec);
      r2 = await next.result;
      next.drop();
      if (!r2 || stopped) return giveUp();
      let p2: AudioPlayer;
      try {
        p2 = createAudioPlayer({ uri: r2.uri });
      } catch {
        return giveUp();
      }
      const t0 = Date.now();
      while (!p2.isLoaded && Date.now() - t0 < 3000) await new Promise((res) => setTimeout(res, 20));
      if (stopped || !p2.isLoaded) {
        try {
          p2.remove();
        } catch {
          // ignore
        }
        return giveUp();
      }
      p2.volume = 1;
      const LEAD = 40;
      const passEnd = countInMs + cycleMs - offMs; // the end of this pass: whole beats after its first note
      const aim = () => {
        if (stopped) return;
        const pos = (player.currentTime ?? 0) * 1000;
        const left = passEnd - (pos > 0 ? pos : Date.now() - anchor);
        if (left > 600) {
          switchTimer = setTimeout(aim, left - 500);
          return;
        }
        switchTimer = setTimeout(() => {
          if (stopped || !r2) return;
          p2.play();
          const prev = player;
          player = p2;
          subs.push(listen(p2));
          cur = nextSpec;
          ({ countInMs, cycleMs, offMs } = r2);
          n = nextSpec.midis.length;
          notesEndMs = countInMs + n * nextSpec.noteMs - offMs;
          anchor = Date.now() + LEAD;
          measured = false;
          lastShown = "";
          chainWaiting = false;
          chain.onPass(k);
          setTimeout(() => {
            try {
              prev.pause();
              prev.remove();
            } catch {
              // ignore
            }
          }, LEAD + 150);
          prepNext(k + 1);
        }, Math.max(0, left - LEAD));
      };
      aim();
    }, 400);
  };

  const stopSound = () => {
    if (stopped) return;
    stopped = true;
    stopView();
    for (const x of subs) x.remove();
    if (switchTimer) clearTimeout(switchTimer);
    try {
      player.pause();
      player.remove();
    } catch {
      // ignore
    }
    for (const b of bodies) {
      try {
        b.pause();
        b.remove();
      } catch {
        // ignore
      }
    }
  };
  // Stopping by the user ends both; the natural end lets the last note ring (the sound stops itself).
  const stop = () => stopSound();
  current = stopSound;
  player.volume = 1;
  // A resume: the same file (already mixed), from the note it resumes on.
  if (startMs > 0) {
    try {
      await player.seekTo(startMs / 1000);
    } catch {
      // plays from the start
    }
  }
  if (stopped) return { stop };
  player.play();
  anchor = Date.now() + START_LATENCY_GUESS - startMs;
  raf = requestAnimationFrame(frame);
  armSecond();
  prepNext(1);
  return { stop };
}
