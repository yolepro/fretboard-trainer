/**
 * Synth pads (S’exercer › Modes): a soft, warm chord sound under the guitar instead of guitar samples.
 * The whole run is synthesized ahead of time into one sound (detuned saws through a gentle low-pass, slow attack and
 * release, a round sine bass), then played by a single player — native: a WAV file / data URI, web: an AudioBuffer.
 * The screen follows the player's own clock.
 */
import { createAudioPlayer, type AudioPlayer } from "expo-audio";

import { initAudio } from "@/src/audio/sampler";
import { renderedPlayback, wavUri } from "@/src/audio/render";
import { webCtx } from "@/src/audio/webAudio";
import { mixLevels } from "@/src/audio/mix";
import { nextLead, relayAim } from "@/src/audio/loop";
import { prepareOnContext, type AudioCtxLike } from "@/src/audio/contextPlayback";
import { awakeEngine, keepAwake } from "@/src/audio/nativeAudio";

export const RATE = 44100; // the sound is never below CD quality: a guitar and clicks are mixed into the pads
/** The pads themselves are computed at 16 kHz: they have little above 4 kHz. */
const PAD_RATE = 16000;
export type PadChord = { bass: number | null; notes: number[]; ms: number }; // midis; `notes` empty: bass only

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * The mix of the whole run (mono, `rate`). The callers mix more into it (guitar, clicks): each call returns its own copy.
 *
 * 1.116.2 — faster (the iPhone took ~8 s before a long run started): all the voices of a chord in one pass, and the
 * pad is computed at 16 kHz then interpolated (a pad has nearly nothing above 4 kHz). The last runs
 * are kept: starting again with the same chords is instant.
 */
export function synthPads(chords: PadChord[], volume: number, rate = RATE): Float32Array {
  const gain = volume * mixLevels.bass; // Réglages › Audio › Mixage › Basse, nappe (E7)
  const key = `${rate}|${gain}|${chords.map((c) => `${c.bass}:${c.notes.join(",")}:${c.ms}`).join(";")}`;
  const hit = padCache.find((e) => e.key === key);
  if (hit) return hit.mix.slice();
  const mix = synthesize(chords, gain, rate);
  padCache.unshift({ key, mix });
  padCache.length = Math.min(padCache.length, 2);
  return mix.slice();
}
const padCache: { key: string; mix: Float32Array }[] = [];

function synthesize(chords: PadChord[], gain: number, rate: number): Float32Array {
  const sr = Math.min(rate, PAD_RATE); // the rate the pad is computed at
  const total = chords.reduce((s, c) => s + c.ms, 0);
  const n = Math.ceil((total / 1000) * sr);
  const lo = new Float32Array(n);
  const ATTACK = 0.45 * sr;
  const RELEASE = 0.7 * sr; // overlaps the next chord: a smooth crossfade
  const DETUNE = [0.9965, 1.0035]; // ± 6 cents: the slow beating that makes it a « pad »
  // A saw softened by two one-pole low-passes (≈ 12 dB/oct around 1 kHz, whatever the rate): warm, not buzzy.
  const LP = 1 - Math.exp((-2 * Math.PI * 1020) / sr);
  const TWO_PI = 2 * Math.PI;
  let start = 0;
  chords.forEach((c, ci) => {
    const len = Math.round((c.ms / 1000) * sr);
    const end = Math.min(n, start + len + (ci < chords.length - 1 ? RELEASE : 0));
    const last = ci === chords.length - 1;
    const inc: number[] = [];
    c.notes.forEach((m) => DETUNE.forEach((d) => inc.push((hz(m) * d) / sr)));
    const ns = inc.length;
    const ph = new Float64Array(ns);
    const lp1 = new Float64Array(ns);
    const lp2 = new Float64Array(ns);
    for (let k = 0; k < ns; k++) ph[k] = (k * 0.137) % 1; // spread phases: no click at the start
    const bassInc = c.bass !== null ? hz(c.bass) / sr : 0;
    let b1 = (ns * 0.137) % 1;
    let b2 = ((ns + 1) * 0.137) % 1;
    for (let i = start; i < end; i++) {
      const t = i - start;
      let env = t < ATTACK ? t / ATTACK : 1;
      if (t > len) env *= Math.max(0, 1 - (t - len) / RELEASE);
      else if (last && t > len - RELEASE) env *= Math.max(0, (len - t) / RELEASE); // the end of the run fades
      let saw = 0;
      for (let k = 0; k < ns; k++) {
        let p = ph[k] + inc[k];
        if (p >= 1) p -= 1;
        ph[k] = p;
        const a = lp1[k] + LP * (2 * p - 1 - lp1[k]);
        lp1[k] = a;
        const q = lp2[k] + LP * (a - lp2[k]);
        lp2[k] = q;
        saw += q;
      }
      let x = saw * 0.055;
      if (bassInc) {
        b1 += bassInc;
        if (b1 >= 1) b1 -= 1;
        b2 += 2 * bassInc;
        if (b2 >= 1) b2 -= 1;
        x += 0.32 * Math.sin(TWO_PI * b1) + 0.06 * Math.sin(TWO_PI * b2);
      }
      lo[i] += x * env * gain;
    }
    start += len;
  });
  // To the asked rate (four points: a straight line would leave a hiss above 12 kHz), with a slow swell (0.15 Hz) for a little movement.
  const N = Math.ceil((total / 1000) * rate);
  const out = new Float32Array(N);
  const step = sr / rate;
  const sw = (TWO_PI * 0.15) / rate;
  let swell = 0.9;
  let turn = 0;
  for (let i = 0; i < N; i++) {
    if (!(i & 63)) turn = (0.9 + 0.1 * Math.sin(sw * (i + 64)) - swell) / 64; // the swell, in short straight lines
    swell += turn;
    const x = i * step;
    const j = x | 0;
    const f = x - j;
    const a = j ? lo[j - 1] : 0;
    const b = j < n ? lo[j] : 0;
    const c = j + 1 < n ? lo[j + 1] : b;
    const d = j + 2 < n ? lo[j + 2] : c;
    out[i] = (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))) * swell;
  }
  return out;
}

/** stop(): at once — or `inMs` from now, fading out in `fadeMs` (another sound takes over: handover.ts). */
export type PadPlayback = { stop: (inMs?: number, fadeMs?: number) => void; positionMs: () => number; ended: () => boolean };
/** A sound loaded, not started: begin(delay in ms); `leadMs`: how long before its start begin() should be called. */
export type PreparedPads = { leadMs: number; begin: (inMs: number) => PadPlayback; cancel: () => void };

/** Stops a media player: at once, or after `inMs`, its volume going down in `fadeMs`. */
function fadeThen(player: AudioPlayer, inMs: number, fadeMs: number, stop: () => void) {
  if (!inMs && !fadeMs) return stop();
  const t0 = Date.now() + inMs;
  const tick = () => {
    const k = fadeMs ? (Date.now() - t0) / fadeMs : 1;
    if (k >= 1) return stop();
    try {
      player.volume = 1 - Math.max(0, k);
    } catch {
      return stop();
    }
    setTimeout(tick, 20);
  };
  setTimeout(tick, inMs);
}

/** A native player of a mix, loaded (or null). */
async function loadPlayer(mix: Float32Array, rate: number): Promise<{ player: AudioPlayer; remove: () => void } | null> {
  const wav = wavUri(mix, rate);
  let player: AudioPlayer;
  try {
    player = createAudioPlayer({ uri: wav.uri });
  } catch {
    wav.remove();
    return null;
  }
  const w0 = Date.now();
  while (!player.isLoaded && Date.now() - w0 < 3000) await new Promise((r) => setTimeout(r, 20));
  const remove = () => {
    try {
      player.pause();
      player.remove();
    } catch {
      // ignore
    }
    wav.remove();
  };
  if (!player.isLoaded) {
    remove();
    return null;
  }
  return { player, remove };
}

/**
 * Plays a mix (looping or not). Resolves with its controls, or null when the sound could not be loaded.
 *
 * `introMs` (looping only): the first part — the count-in — is heard once, then the rest loops with no gap. On the
 * web and in a compiled app, the engine plays both parts (contextPlayback.ts); in Expo Go, a second player holding the rest is loaded
 * while the first plays and started right when it ends. positionMs() then counts the intro once: intro + time in
 * the loop. (Before, the first pass was played alone and the loop started after it: a pause at the end of pass 1.)
 */
export async function playPads(mix: Float32Array, loop: boolean, onEnd: () => void, rate = RATE, introMs = 0): Promise<PadPlayback | null> {
  return (await preparePads(mix, loop, onEnd, rate, introMs))?.begin(0) ?? null;
}

/** The same, loaded only: it starts when begin() is called — on a bar line of the sound it replaces, for instance. */
export async function preparePads(mix: Float32Array, loop: boolean, onEnd: () => void, rate = RATE, introMs = 0): Promise<PreparedPads | null> {
  // rate: 44.1 kHz everywhere (1.184.0).
  const durationMs = (mix.length / rate) * 1000;
  const intro = loop ? Math.max(0, Math.min(introMs, durationMs - 50)) : 0;
  if (!renderedPlayback) {
    // Web: an AudioBuffer, looped by the browser, after the intro.
    const ctx = webCtx();
    if (!ctx) return null;
    return { leadMs: ENGINE_LEAD_MS, begin: prepareOnContext(ctx as unknown as AudioCtxLike, mix, loop, onEnd, rate, introMs), cancel: () => {} };
  }
  // Phones, in a development build: the same, on react-native-audio-api — exact loops (FS-97).
  const engine = await awakeEngine();
  if (engine) {
    try {
      const start = prepareOnContext(engine, mix, loop, onEnd, rate, introMs);
      const begin = (inMs: number) => {
        const p = start(inMs);
        keepAwake(engine, p.ended);
        return p;
      };
      return { leadMs: ENGINE_LEAD_MS, begin, cancel: () => {} };
    } catch {
      // the engine failed: the media players below
    }
  }
  initAudio();
  const first = await loadPlayer(mix, rate);
  if (!first) return null;
  // A media player starts at once, a moment after it is asked to (its latency): begin() is called that much ahead.
  return { leadMs: PLAYER_LEAD_MS, begin: () => playLoaded(first, mix, loop, onEnd, rate, intro), cancel: first.remove };
}
const ENGINE_LEAD_MS = 100;
const PLAYER_LEAD_MS = 40;

/** The phones' media players (Expo Go), the first one loaded. */
function playLoaded(first: { player: AudioPlayer; remove: () => void }, mix: Float32Array, loop: boolean, onEnd: () => void, rate: number, intro: number): PadPlayback {
  const durationMs = (mix.length / rate) * 1000;
  const bodyMs = durationMs - intro;
  const started = Date.now();
  let stopped = false;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : 0);
  if (!loop) {
    const { player } = first;
    player.play();
    // The end: from the player's position, checked a few times a second.
    const watch = setInterval(() => {
      if (stopped) return;
      const pos = num(player.currentTime) * 1000;
      if (pos >= durationMs - 60 || Date.now() - started > durationMs + 1500) {
        stop();
        onEnd();
      }
    }, 200);
    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(watch);
      first.remove();
    };
    return { stop: (inMs = 0, fadeMs = 0) => fadeThen(player, inMs, fadeMs, stop), ended: () => stopped, positionMs: () => num(player.currentTime) * 1000 || Math.min(Date.now() - started, durationMs) };
  }
  // Looping (FS-97): never the player's own loop — on iOS it seeks back to the start, a gap at every repeat. Players
  // relay each other: each started right when the one before ends (aimed from its own position, a little early: its
  // start latency, measured at each relay). The first plays the intro (count-in, a start in the middle) and the first
  // pass; then two players of the loop take turns.
  type Loaded = { player: AudioPlayer; remove: () => void };
  const body = intro ? mix.subarray(Math.round((intro / 1000) * rate)) : mix;
  let cur: { p: Loaded; lenMs: number; offset: number; at: number } = { p: first, lenMs: durationMs, offset: 0, at: started };
  const pool: Loaded[] = []; // the loop's players, waiting their turn
  let lead = 40;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let fallback = false; // no second player: the end is reported, the caller starts again
  let closing = false; // about to give way to another sound: no more relay
  let broken = false; // a loop player could not be loaded
  const all = new Set<Loaded>([first]);
  first.player.play();
  const relay = () => {
    if (stopped || closing) return;
    const nxt = pool.shift();
    if (!nxt) {
      // The one that just ended is being rewound (a very short loop): a moment later.
      // Alone (the other one could not be loaded): nobody will ever take over.
      if (broken || all.size < 2) fallback = true;
      else timer = setTimeout(relay, 30);
      return;
    }
    const pos = num(cur.p.player.currentTime) * 1000 || Date.now() - cur.at;
    const aim = relayAim(cur.lenMs - pos, lead);
    if ("lookAgainIn" in aim) {
      pool.unshift(nxt);
      timer = setTimeout(relay, aim.lookAgainIn);
      return;
    }
    timer = setTimeout(() => {
      if (stopped || closing) return;
      const call = Date.now();
      nxt.player.play();
      const old = cur.p;
      cur = { p: nxt, lenMs: bodyMs, offset: intro, at: call };
      // Its start latency, measured once it plays: the next relay aims with it.
      const probe = setInterval(() => {
        const q = num(nxt.player.currentTime);
        if (stopped || q) {
          clearInterval(probe);
          if (q) lead = nextLead(lead, Date.now() - call - q * 1000);
        }
      }, 10);
      // The one that ended: rewound, it waits its turn again (the first one, holding the intro, is freed).
      setTimeout(() => {
        if (stopped) return;
        if (old === first && intro) {
          all.delete(old);
          old.remove();
          return;
        }
        try {
          old.player.pause();
          Promise.resolve(old.player.seekTo(0, 0, 0)).catch(() => {});
        } catch {
          // ignore
        }
        pool.push(old);
      }, 400);
      timer = setTimeout(relay, Math.max(0, bodyMs - 1500));
    }, aim.startIn);
  };
  // The loop's players: one more (two if the first holds an intro), loaded while the first one plays.
  (async () => {
    for (let k = 0; k < (intro ? 2 : 1); k++) {
      const l = await loadPlayer(body, rate);
      if (!l) break;
      if (stopped) return l.remove();
      all.add(l);
      pool.push(l);
    }
    // Without an intro the first one is a loop player too: it joins the pool when it has been relayed, as the others do.
    // (Put there now as well, it was in it twice: after three passes it relayed itself, and a whole pass was silent.)
    if (!pool.length) {
      broken = true;
      fallback = true;
      return;
    }
    relay();
  })();
  // No second player (it could not be loaded): the end of the first is reported, as before.
  const watch = setInterval(() => {
    if (stopped || !fallback) return;
    const pos = num(cur.p.player.currentTime) * 1000;
    if (pos >= cur.lenMs - 60 || Date.now() - cur.at > cur.lenMs + 1500) {
      stop();
      onEnd();
    }
  }, 200);
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearInterval(watch);
    if (timer) clearTimeout(timer);
    all.forEach((l) => l.remove());
  };
  return {
    stop: (inMs = 0, fadeMs = 0) => {
      closing = true;
      fadeThen(cur.p.player, inMs, fadeMs, stop);
    },
    ended: () => stopped,
    positionMs: () => {
      const q = num(cur.p.player.currentTime) * 1000;
      const inPlayer = q || Math.min(Date.now() - cur.at, cur.lenMs);
      return cur.offset + Math.min(inPlayer, cur.lenMs);
    },
  };
}

