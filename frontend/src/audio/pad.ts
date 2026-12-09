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

/** The mix of the whole run (mono, RATE). */
export function synthPads(chords: PadChord[], volume: number, rate = RATE): Float32Array {
  // rate: 16 kHz by default; the samples' rate when guitar notes are mixed in too (Modes, relative modes).
  const total = chords.reduce((s, c) => s + c.ms, 0);
  const n = Math.ceil((total / 1000) * rate);
  const out = new Float32Array(n);
  const ATTACK = 0.45 * rate;
  const RELEASE = 0.7 * rate; // overlaps the next chord: a smooth crossfade
  const DETUNE = [0.9965, 1.0035]; // ± 6 cents: the slow beating that makes it a « pad »
  let start = 0;
  chords.forEach((c, ci) => {
    const len = Math.round((c.ms / 1000) * rate);
    const end = Math.min(n, start + len + (ci < chords.length - 1 ? RELEASE : 0));
    const voices: { inc: number; amp: number; kind: "saw" | "sine" }[] = [];
    c.notes.forEach((m) => DETUNE.forEach((d) => voices.push({ inc: (hz(m) * d) / rate, amp: 0.055, kind: "saw" })));
    if (c.bass !== null) {
      voices.push({ inc: hz(c.bass) / rate, amp: 0.32, kind: "sine" });
      voices.push({ inc: (hz(c.bass) * 2) / rate, amp: 0.06, kind: "sine" });
    }
    voices.forEach((v, k) => {
      let ph = (k * 0.137) % 1; // spread phases: no click at the start
      let lp1 = 0;
      let lp2 = 0;
      for (let i = start; i < end; i++) {
        ph += v.inc;
        if (ph >= 1) ph -= 1;
        const t = i - start;
        let env = t < ATTACK ? t / ATTACK : 1;
        if (t > len) env *= Math.max(0, 1 - (t - len) / RELEASE);
        else if (ci === chords.length - 1 && t > len - RELEASE) env *= Math.max(0, (len - t) / RELEASE); // the end of the run fades
        let x: number;
        if (v.kind === "sine") x = Math.sin(2 * Math.PI * ph);
        else {
          // A saw softened by two one-pole low-passes (≈ 12 dB/oct around 1 kHz): warm, not buzzy.
          x = 2 * ph - 1;
          lp1 += 0.33 * (x - lp1);
          lp2 += 0.33 * (lp1 - lp2);
          x = lp2;
        }
        out[i] += x * v.amp * env * volume * mixLevels.bass; // Réglages › Audio › Mixage › Basse, nappe (E7)
      }
    });
    start += len;
  });
  // A slow swell (0.15 Hz) for a little movement.
  for (let i = 0; i < n; i++) out[i] *= 0.9 + 0.1 * Math.sin((2 * Math.PI * 0.15 * i) / rate);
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
