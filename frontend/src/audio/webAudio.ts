import { Platform } from "react-native";
import { Asset } from "expo-asset";

import type { Tone } from "@/src/audio/dsp";

/**
 * Web only: sample-accurate playback with the Web Audio API. HTML <audio> elements (what expo-audio uses on the
 * web) start with a variable delay and their seeks are asynchronous, so notes and metronome drift apart. Here every
 * sound is decoded once into an AudioBuffer and started at an exact time of the audio clock, scheduled a little
 * ahead by the sequencer: the JS thread being busy (re-renders) no longer moves the sounds.
 */
type Ctx = AudioContext;
const AC: (new () => Ctx) | undefined =
  Platform.OS === "web" && typeof window !== "undefined"
    ? ((window as unknown as { AudioContext?: new () => Ctx; webkitAudioContext?: new () => Ctx }).AudioContext ??
      (window as unknown as { webkitAudioContext?: new () => Ctx }).webkitAudioContext)
    : undefined;

/** True on the web when the Web Audio API exists: the sequencer then schedules the sounds ahead of time. */
export const webAudioScheduling = !!AC;

let ctx: Ctx | null = null;
export function webCtx(): Ctx | null {
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Call from a user gesture (Play button): browsers keep the audio clock suspended until then. */
export function resumeWebAudio() {
  const c = webCtx();
  if (c && c.state !== "running") c.resume().catch(() => {});
}

const buffers = new Map<number, AudioBuffer>();
/**
 * Where each sound really starts (seconds): the guitar recordings open on ~50 ms of silence (and an mp3 adds its own
 * padding), so a note started on the beat was heard late. Playback starts at the first sample above 2 % of the peak,
 * minus 1 ms — the iOS / Android mixes already cut it (scripts/build-pcm.py).
 */
const onsets = new Map<number, number>();
function onsetOf(buf: AudioBuffer): number {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  if (!peak) return 0;
  const lim = 0.02 * peak;
  const max = Math.min(d.length, Math.round(0.25 * buf.sampleRate)); // never more than 250 ms
  for (let i = 0; i < max; i++) if (Math.abs(d[i]) > lim) return Math.max(0, i / buf.sampleRate - 0.001);
  return 0;
}
const loading = new Map<number, Promise<AudioBuffer | null>>();

/** Decodes a bundled sound (by its require() module id) once; later calls reuse the buffer. */
export function loadWebBuffer(mod: number): Promise<AudioBuffer | null> {
  const c = webCtx();
  if (!c) return Promise.resolve(null);
  const have = buffers.get(mod);
  if (have) return Promise.resolve(have);
  let p = loading.get(mod);
  if (!p) {
    p = (async () => {
      try {
        const uri = Asset.fromModule(mod).uri;
        const data = await (await fetch(uri)).arrayBuffer();
        const buf = await c.decodeAudioData(data);
        buffers.set(mod, buf);
        onsets.set(mod, onsetOf(buf));
        return buf;
      } catch {
        return null;
      } finally {
        loading.delete(mod);
      }
    })();
    loading.set(mod, p);
  }
  return p;
}

/** Audio-clock time (seconds) of a Date.now() timestamp. */
const toCtxTime = (c: Ctx, atMs: number) => Math.max(c.currentTime, c.currentTime + (atMs - Date.now()) / 1000);

type Voice = { src: AudioBufferSourceNode; gain: GainNode };
let lastNote: Voice | null = null;
/** Every sound started or scheduled and not finished yet: Stop silences them all, even those due in a moment. */
const live = new Set<Voice>();

/**
 * Starts a decoded sound at `atMs` (Date.now() time). `mono`: a new note fades the previous one out (80 ms), like
 * the native player. Returns false when the sound isn't decoded yet (the caller then falls back to the <audio> path).
 */
export function playWebBuffer(
  mod: number,
  atMs: number,
  volume: number,
  rate = 1,
  mono = false,
  group?: Set<{ src: AudioBufferSourceNode; gain: GainNode }>, // collects the voices (to stop just them later)
  opts?: { lenMs?: number; tone?: Tone }, // cut after lenMs (a short fade); filtered (the groove's guitar colour)
): boolean {
  const c = webCtx();
  const buf = buffers.get(mod);
  if (!c || !buf) return false;
  const t = toCtxTime(c, atMs);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(rate, t);
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t);
  let node: AudioNode = src;
  const t2 = opts?.tone;
  const filter = (type: BiquadFilterType, f: number, q: number, g = 0) => {
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.gain.value = g;
    node.connect(b);
    node = b;
  };
  if (t2?.hp) filter("highpass", t2.hp, 0.6);
  (t2?.peaks ?? []).forEach(([f, g, q]) => filter("peaking", f, q ?? 1, g));
  if (t2?.lp) filter("lowpass", t2.lp, 0.6);
  node.connect(gain).connect(c.destination);
  src.start(t, onsets.get(mod) ?? 0);
  if (opts?.lenMs !== undefined) {
    const end = t + opts.lenMs / 1000;
    gain.gain.setValueAtTime(volume, end);
    gain.gain.setTargetAtTime(0.0001, end, 0.02);
    src.stop(end + 0.15);
  }
  const voice = { src, gain };
  live.add(voice);
  group?.add(voice);
  src.onended = () => {
    live.delete(voice);
    group?.delete(voice);
  };
  if (mono) {
    if (lastNote) {
      const { src: ps, gain: pg } = lastNote;
      try {
        pg.gain.setValueAtTime(pg.gain.value, t);
        pg.gain.linearRampToValueAtTime(0.0001, t + 0.08);
        ps.stop(t + 0.1);
      } catch {
        // already stopped
      }
    }
    lastNote = voice;
  }
  return true;
}

/** Fades out and stops these voices only (e.g. a chord), leaving other sounds alone. */
export function stopWebVoices(group: Set<{ src: AudioBufferSourceNode; gain: GainNode }>) {
  const c = webCtx();
  if (!c) return;
  const t = c.currentTime;
  group.forEach(({ src, gain }) => {
    try {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0.0001, t + 0.12);
      src.stop(t + 0.15);
    } catch {
      // already stopped
    }
  });
  group.clear();
}

/** Stops every scheduled / ringing sound (Stop button, end of an exercise). */
export function stopWebNotes() {
  const c = webCtx();
  if (!c) return;
  live.forEach(({ src, gain }) => {
    try {
      gain.gain.cancelScheduledValues(c.currentTime);
      gain.gain.setValueAtTime(0.0001, c.currentTime);
      src.stop();
    } catch {
      // not started yet / already stopped
    }
  });
  live.clear();
  lastNote = null;
}
