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

export const RATE = 16000; // a pad has little above 4 kHz: enough, and light to compute
export type PadChord = { bass: number | null; notes: number[]; ms: number }; // midis; `notes` empty: bass only

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * The mix of the whole run (mono, `rate`). The callers mix more into it (guitar, clicks): each call returns its own copy.
 *
 * 1.116.2 — faster (the iPhone took ~8 s before a long run started): all the voices of a chord in one pass, and above
 * 16 kHz the pad is computed at half the rate then interpolated (a pad has nearly nothing above 4 kHz). The last runs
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
  const sr = rate > RATE ? rate / 2 : rate; // the rate the pad is computed at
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
  // To the asked rate (linear interpolation), with a slow swell (0.15 Hz) for a little movement.
  const N = Math.ceil((total / 1000) * rate);
  const out = new Float32Array(N);
  const step = sr / rate;
  const sw = (TWO_PI * 0.15) / rate;
  for (let i = 0; i < N; i++) {
    const x = i * step;
    const j = x | 0;
    const a = j < n ? lo[j] : 0;
    const b = j + 1 < n ? lo[j + 1] : a;
    out[i] = (a + (b - a) * (x - j)) * (0.9 + 0.1 * Math.sin(sw * i));
  }
  return out;
}

export type PadPlayback = { stop: () => void; positionMs: () => number };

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
 * web, the browser loops the part itself (loopStart); on the phones, a second player holding the rest is loaded
 * while the first plays and started right when it ends. positionMs() then counts the intro once: intro + time in
 * the loop. (Before, the first pass was played alone and the loop started after it: a pause at the end of pass 1.)
 */
export async function playPads(mix: Float32Array, loop: boolean, onEnd: () => void, rate = RATE, introMs = 0): Promise<PadPlayback | null> {
  // rate: the pads, 16 kHz; the swing backing (backing.ts), the samples' rate.
  const durationMs = (mix.length / rate) * 1000;
  const intro = loop ? Math.max(0, Math.min(introMs, durationMs - 50)) : 0;
  const bodyMs = durationMs - intro;
  const inLoop = (t: number) => (t < intro ? t : intro + ((t - intro) % bodyMs));
  if (!renderedPlayback) {
    // Web: an AudioBuffer, looped by the browser (after the intro: loopStart).
    const ctx = webCtx();
    if (!ctx) return null;
    const buf = ctx.createBuffer(1, mix.length, rate);
    buf.getChannelData(0).set(mix);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    if (loop && intro) {
      src.loopStart = intro / 1000;
      src.loopEnd = buf.duration;
    }
    src.connect(ctx.destination);
    const t0 = ctx.currentTime;
    src.start();
    let stopped = false;
    src.onended = () => {
      if (!stopped) onEnd();
    };
    return {
      stop: () => {
        stopped = true;
        try {
          src.stop();
        } catch {
          // ignore
        }
      },
      positionMs: () => {
        const t = (ctx.currentTime - t0) * 1000;
        return loop ? inLoop(t) : Math.min(t, durationMs);
      },
    };
  }
  initAudio();
  const first = await loadPlayer(mix, rate);
  if (!first) return null;
  const { player } = first;
  // Looping after an intro: the rest, in a player of its own, ready before the first one ends.
  let next: { player: AudioPlayer; remove: () => void } | null = null;
  let nextStarted = 0; // Date.now() when the rest started
  let switchTimer: ReturnType<typeof setTimeout> | null = null;
  player.loop = loop && !intro;
  player.play();
  const started = Date.now();
  let stopped = false;
  let fallback = false; // the rest could not be loaded: the end is reported, the caller starts the loop again
  if (loop && intro) {
    loadPlayer(mix.subarray(Math.round((intro / 1000) * rate)), rate).then((n) => {
      if (!n) {
        fallback = true;
        return;
      }
      if (stopped) return n.remove();
      next = n;
      n.player.loop = true;
      // Aimed at the end of the first player, from its own position; started a little early (its start latency).
      const LEAD = 40;
      const aim = () => {
        if (stopped) return;
        const pos = (player.currentTime ?? 0) * 1000;
        const left = durationMs - (pos > 0 ? pos : Date.now() - started);
        if (left > 600) {
          switchTimer = setTimeout(aim, left - 500);
          return;
        }
        switchTimer = setTimeout(() => {
          if (stopped || !next) return;
          next.player.play();
          nextStarted = Date.now();
          // The first one ends by itself; freed a moment later.
          setTimeout(() => first.remove(), 400);
        }, Math.max(0, left - LEAD));
      };
      aim();
    });
  }
  // The end (non-looping): from the player's position, checked a few times a second.
  const watch = setInterval(() => {
    if (stopped || (loop && !fallback)) return;
    const pos = (player.currentTime ?? 0) * 1000;
    if (pos >= durationMs - 60 || Date.now() - started > durationMs + 1500) {
      stop();
      onEnd();
    }
  }, 200);
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearInterval(watch);
    if (switchTimer) clearTimeout(switchTimer);
    first.remove();
    next?.remove();
  };
  return {
    stop,
    positionMs: () => {
      if (nextStarted && next) {
        const q = next.player.currentTime;
        const inBody = typeof q === "number" && Number.isFinite(q) && q > 0 ? q * 1000 : (Date.now() - nextStarted) % bodyMs;
        return intro + inBody;
      }
      const p = player.currentTime;
      if (typeof p === "number" && Number.isFinite(p) && p > 0) return Math.min(p * 1000, loop && intro ? durationMs : Infinity);
      const t = Date.now() - started;
      return loop ? inLoop(t) : t;
    },
  };
}
