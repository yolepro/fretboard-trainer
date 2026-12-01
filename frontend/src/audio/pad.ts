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
        out[i] += x * v.amp * env * volume * mixLevels.band; // Réglages › Audio › Mixage (E7)
      }
    });
    start += len;
  });
  // A slow swell (0.15 Hz) for a little movement.
  for (let i = 0; i < n; i++) out[i] *= 0.9 + 0.1 * Math.sin((2 * Math.PI * 0.15 * i) / rate);
  return out;
}

export type PadPlayback = { stop: () => void; positionMs: () => number };

/** Plays a mix (looping or not). Resolves with its controls, or null when the sound could not be loaded. */
export async function playPads(mix: Float32Array, loop: boolean, onEnd: () => void, rate = RATE): Promise<PadPlayback | null> {
  // rate: the pads, 16 kHz; the swing backing (backing.ts), the samples' rate.
  const durationMs = (mix.length / rate) * 1000;
  if (!renderedPlayback) {
    // Web: an AudioBuffer, looped by the browser.
    const ctx = webCtx();
    if (!ctx) return null;
    const buf = ctx.createBuffer(1, mix.length, rate);
    buf.getChannelData(0).set(mix);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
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
        return loop ? t % durationMs : Math.min(t, durationMs);
      },
    };
  }
  initAudio();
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
  if (!player.isLoaded) {
    try {
      player.remove();
    } catch {
      // ignore
    }
    wav.remove();
    return null;
  }
  player.loop = loop;
  player.play();
  const started = Date.now();
  let stopped = false;
  // The end (non-looping): from the player's position, checked a few times a second.
  const watch = setInterval(() => {
    if (stopped || loop) return;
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
    try {
      player.pause();
      player.remove();
    } catch {
      // ignore
    }
    wav.remove();
  };
  return {
    stop,
    positionMs: () => {
      const p = player.currentTime;
      if (typeof p === "number" && Number.isFinite(p) && p > 0) return p * 1000;
      const t = Date.now() - started;
      return loop ? t % durationMs : t;
    },
  };
}
