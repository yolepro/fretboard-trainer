import { feedbackVolume } from "@/src/audio/feedback";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

import { loadWebBuffer, playWebBuffer, stopWebVoices, webAudioScheduling } from "@/src/audio/webAudio";
import type { Tone } from "@/src/audio/dsp";
import { mixLevels } from "@/src/audio/mix";
import { CLICK_LEVEL, clickAsset, clickSound, type ClickSound } from "@/src/audio/click";

// Acoustic guitar samples E2 (MIDI 40) → D5 (MIDI 74), bundled locally (works offline).
const SAMPLES: Record<number, number> = {
  40: require("../../assets/sounds/E2.mp3"),
  41: require("../../assets/sounds/F2.mp3"),
  42: require("../../assets/sounds/Fs2.mp3"),
  43: require("../../assets/sounds/G2.mp3"),
  44: require("../../assets/sounds/Gs2.mp3"),
  45: require("../../assets/sounds/A2.mp3"),
  46: require("../../assets/sounds/As2.mp3"),
  47: require("../../assets/sounds/B2.mp3"),
  48: require("../../assets/sounds/C3.mp3"),
  49: require("../../assets/sounds/Cs3.mp3"),
  50: require("../../assets/sounds/D3.mp3"),
  51: require("../../assets/sounds/Ds3.mp3"),
  52: require("../../assets/sounds/E3.mp3"),
  53: require("../../assets/sounds/F3.mp3"),
  54: require("../../assets/sounds/Fs3.mp3"),
  55: require("../../assets/sounds/G3.mp3"),
  56: require("../../assets/sounds/Gs3.mp3"),
  57: require("../../assets/sounds/A3.mp3"),
  58: require("../../assets/sounds/As3.mp3"),
  59: require("../../assets/sounds/B3.mp3"),
  60: require("../../assets/sounds/C4.mp3"),
  61: require("../../assets/sounds/Cs4.mp3"),
  62: require("../../assets/sounds/D4.mp3"),
  63: require("../../assets/sounds/Ds4.mp3"),
  64: require("../../assets/sounds/E4.mp3"),
  65: require("../../assets/sounds/F4.mp3"),
  66: require("../../assets/sounds/Fs4.mp3"),
  67: require("../../assets/sounds/G4.mp3"),
  68: require("../../assets/sounds/Gs4.mp3"),
  69: require("../../assets/sounds/A4.mp3"),
  70: require("../../assets/sounds/As4.mp3"),
  71: require("../../assets/sounds/B4.mp3"),
  72: require("../../assets/sounds/C5.mp3"),
  73: require("../../assets/sounds/Cs5.mp3"),
  74: require("../../assets/sounds/D5.mp3"),
};
const MIN = 40;
const MAX = 74;

const players = new Map<number, AudioPlayer>();
// Players that are paused at position 0: the next play() needs no seek, so it starts immediately.
const fresh = new Set<number>();
let modeReady = false;

function getPlayer(base: number) {
  let p = players.get(base);
  if (!p) {
    p = createAudioPlayer(SAMPLES[base]);
    players.set(base, p);
    fresh.add(base);
  }
  return p;
}

function resolve(midi: number): { base: number; rate: number } {
  if (midi >= MIN && midi <= MAX) return { base: midi, rate: 1 };
  if (midi > MAX) {
    const down = midi - 12;
    if (down >= MIN && down <= MAX) return { base: down, rate: 2 };
    return { base: MAX, rate: Math.min(2, Math.pow(2, (midi - MAX) / 12)) };
  }
  return { base: MIN, rate: Math.max(0.5, Math.pow(2, (midi - MIN) / 12)) };
}

// iOS: "doNotMix" makes expo-audio reset the session mode to .default (the mic stream
// leaves it in .measurement, which lowers the output) and routes playback to the loudspeaker.
export function restorePlaybackMode() {
  return setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldRouteThroughEarpiece: false,
    interruptionMode: "doNotMix",
  });
}

export async function initAudio() {
  if (modeReady) return;
  modeReady = true;
  try {
    await restorePlaybackMode();
  } catch {
    modeReady = false;
  }
}

const releaseTimers = new Map<number, ReturnType<typeof setTimeout>[]>();
const FADE_STEPS = 5;
const FADE_MS = 120;
let current: number | null = null;

function clearRelease(base: number) {
  releaseTimers.get(base)?.forEach(clearTimeout);
  releaseTimers.delete(base);
}

/** Quick fade-out then pause, so the previous note doesn't ring under the new one. */
function fadeOut(base: number) {
  const p = players.get(base);
  if (!p) return;
  clearRelease(base);
  const start = p.volume;
  const timers: ReturnType<typeof setTimeout>[] = [];
  for (let i = 1; i <= FADE_STEPS; i++) {
    timers.push(
      setTimeout(() => {
        try {
          if (i === FADE_STEPS) {
            p.pause();
            // Rewind now, while nothing is playing, so the next use of this note starts without a seek.
            Promise.resolve(p.seekTo(0))
              .then(() => fresh.add(base))
              .catch(() => {});
          } else p.volume = start * (1 - i / FADE_STEPS);
        } catch {
          // ignore
        }
      }, (FADE_MS / FADE_STEPS) * i),
    );
  }
  releaseTimers.set(base, timers);
}

/**
 * Plays a note. It rings naturally until another note is played, which stops it. `atMs` (web, Date.now() time):
 * start exactly then on the Web Audio clock — used by the sequencer, which schedules the notes a little ahead.
 */
export function playNote(midi: number, volume = 1, atMs?: number) {
  initAudio();
  volume *= mixLevels.guitar; // Réglages › Audio › Mixage (E7)
  if (atMs !== undefined && webAudioScheduling) {
    const { base, rate } = resolve(midi);
    if (playWebBuffer(SAMPLES[base], atMs, volume, rate, true)) return;
    // Not decoded yet: play it at its time with the <audio> player.
    setTimeout(() => playNote(midi, mixLevels.guitar ? volume / mixLevels.guitar : 0), Math.max(0, atMs - Date.now())); // the level: once
    return;
  }
  const { base, rate } = resolve(midi);
  if (current !== null && current !== base) fadeOut(current);
  current = base;
  const p = getPlayer(base);
  clearRelease(base);
  try {
    p.volume = volume;
    p.shouldCorrectPitch = false;
    p.setPlaybackRate(rate);
    if (!fresh.has(base)) p.seekTo(0);
    fresh.delete(base);
    p.play();
  } catch {
    // player not ready yet; ignore single tap
  }
}

/**
 * Plays several notes that ring TOGETHER (playNote is monophonic: each note stops the previous one).
 * `times` = offsets in ms (arpeggio, strum). Web: scheduled on the Web Audio clock; native: one player per note.
 */
const chordBases = new Set<number>();
const chordVoices = new Set<{ src: AudioBufferSourceNode; gain: GainNode }>();
let chordTimers: ReturnType<typeof setTimeout>[] = [];

/** Stops a chord that is still ringing (quick fade), and any of its notes not started yet. */
export function stopChordNotes() {
  chordTimers.forEach(clearTimeout);
  chordTimers = [];
  if (webAudioScheduling) stopWebVoices(chordVoices);
  chordBases.forEach((b) => fadeOut(b));
  chordBases.clear();
}

/** A note of a chord: when (ms from now), and optionally how long (ms), how loud (× volume) and its tone (web). */
export type ChordNote = { midi: number; at: number; len?: number; gain?: number; tone?: Tone };
/** `keep`: the notes already scheduled ring on (the next pass of a loop, scheduled ahead — FS-97). */
export function playChordNotes(notes: ChordNote[], volume = 1, keep = false) {
  initAudio();
  volume *= mixLevels.guitar; // Réglages › Audio › Mixage (E7)
  if (!keep) stopChordNotes(); // the previous chord must not ring under this one
  // The polyphonic notes must not be faded by the next monophonic playNote's “previous note”.
  current = null;
  const now = Date.now();
  if (webAudioScheduling) {
    const allReady = notes.every((n) =>
      playWebBuffer(SAMPLES[resolve(n.midi).base], now + 30 + n.at, volume * (n.gain ?? 1), resolve(n.midi).rate, false, chordVoices, n.len !== undefined || n.tone ? { lenMs: n.len, tone: n.tone } : undefined),
    );
    if (allReady) return;
  }
  notes.forEach((n) =>
    chordTimers.push(setTimeout(() => {
      const { base, rate } = resolve(n.midi);
      chordBases.add(base);
      const p = getPlayer(base);
      clearRelease(base);
      try {
        p.volume = Math.min(1, volume * (n.gain ?? 1));
        p.shouldCorrectPitch = false;
        p.setPlaybackRate(rate);
        if (fresh.has(base)) {
          fresh.delete(base);
          p.play();
        } else {
          Promise.resolve(p.seekTo(0))
            .catch(() => {})
            .then(() => p.play());
        }
      } catch {
        // player not ready yet
      }
    }, n.at)),
  );
}

/** Pauses every note and feedback sound. Also called before the mic starts: on iPhone, a player left “playing” after
 *  its sound ended kept the microphone stream silent (only the first note of a challenge was heard). */
export function stopAll() {
  const pause = (p: AudioPlayer | undefined) => {
    try {
      p?.pause();
    } catch {
      // ignore
    }
  };
  players.forEach(pause);
  Object.values(feedbackPlayers).forEach(pause);
}

export function playSequence(midis: number[], volume = 1, gapMs = 380): () => void {
  const timers = midis.map((m, i) => setTimeout(() => playNote(m, volume), i * gapMs));
  return () => timers.forEach(clearTimeout);
}

/** Creates the players for these notes ahead of time, so the first play of each note has no loading delay. */
export function preloadNotes(midis: number[]) {
  initAudio();
  new Set(midis.map((m) => resolve(m).base)).forEach((base) => {
    if (webAudioScheduling) loadWebBuffer(SAMPLES[base]);
    try {
      getPlayer(base);
    } catch {
      // ignore
    }
  });
}

// ---- Count-in and metronome clicks (the sound chosen in Réglages: click.ts, FS-65) ----
const CLICK_COUNT = 4; // one dedicated player per beat of the bar: each beat always has its own, ready-to-play sound
let clickPlayers: AudioPlayer[] = [];
let clickReady: boolean[] = [];
let clickOf: ClickSound | null = null; // the sound the players were made with

function clickPlayer(i: number) {
  if (clickOf !== clickSound()) {
    // The sound changed in Réglages: new players.
    clickPlayers.forEach((p) => {
      try {
        p.remove();
      } catch {
        // ignore
      }
    });
    clickPlayers = [];
    clickReady = [];
    clickOf = clickSound();
  }
  if (!clickPlayers[i]) {
    clickPlayers[i] = createAudioPlayer(clickAsset(i));
    clickReady[i] = true;
  }
  return clickPlayers[i];
}

export function preloadClicks() {
  initAudio();
  if (webAudioScheduling) {
    loadWebBuffer(clickAsset(0));
    loadWebBuffer(clickAsset(1));
  }
  try {
    for (let i = 0; i < CLICK_COUNT; i++) clickPlayer(i);
  } catch {
    // ignore
  }
}

/** A click (count-in, metronome): beat 0 of the bar is the accented sound, the others the softer one. `volume`: Réglages › Volume. */
export function playClick(beat: number, volume = 1, atMs?: number) {
  initAudio();
  volume *= mixLevels.click * CLICK_LEVEL; // Réglages › Audio › Mixage (E7), the same level as the mixed clicks
  const i = Math.max(0, Math.min(CLICK_COUNT - 1, beat));
  if (atMs !== undefined && webAudioScheduling) {
    if (playWebBuffer(clickAsset(i), atMs, volume)) return;
    const level = mixLevels.click * CLICK_LEVEL;
    setTimeout(() => playClick(beat, level ? volume / level : 0), Math.max(0, atMs - Date.now())); // the level: once
    return;
  }
  try {
    const p = clickPlayer(i);
    p.volume = volume;
    if (!clickReady[i]) {
      try {
        p.seekTo(0);
      } catch {
        // not loaded yet: it starts at 0 anyway
      }
    }
    clickReady[i] = false;
    p.play();
    // Rewind once the short sound is over, so the next count-in starts with no seek.
    setTimeout(() => {
      try {
        Promise.resolve(p.seekTo(0))
          .then(() => {
            clickReady[i] = true;
          })
          .catch(() => {});
      } catch {
        // ignore
      }
    }, 400);
  } catch {
    // ignore
  }
}

// ---- Answer feedback (Oreille): crystal ping when right, soft low “no” when wrong ----
const FEEDBACK = {
  success: require("../../assets/sounds/success.wav"),
  error: require("../../assets/sounds/error.wav"),
  found: require("../../assets/sounds/found.wav"), // challenges: one note found (lighter than “success”)
  tick: require("../../assets/sounds/tick.wav"), // challenges: note found on the guitar (very short, the guitar still rings)
};
export const FEEDBACK_MS = { success: 800, error: 600, found: 160, tick: 70 };
const feedbackPlayers: Partial<Record<keyof typeof FEEDBACK, AudioPlayer>> = {};

function feedbackPlayer(kind: keyof typeof FEEDBACK) {
  let p = feedbackPlayers[kind];
  if (!p) {
    p = createAudioPlayer(FEEDBACK[kind]);
    feedbackPlayers[kind] = p;
  }
  return p;
}

export function preloadFeedback() {
  initAudio();
  if (webAudioScheduling) {
    loadWebBuffer(FEEDBACK.success);
    loadWebBuffer(FEEDBACK.error);
    loadWebBuffer(FEEDBACK.found);
    loadWebBuffer(FEEDBACK.tick);
  }
  try {
    feedbackPlayer("success");
    feedbackPlayer("error");
    feedbackPlayer("found");
    feedbackPlayer("tick");
  } catch {
    // ignore
  }
}

/** `overGuitar`: right after the app's own guitar (the listening quizzes) — kept under it (FS-107). */
export function playFeedback(kind: keyof typeof FEEDBACK, volume = 1, overGuitar = false) {
  initAudio();
  const v = feedbackVolume(kind, volume, overGuitar ? { overGuitar: mixLevels.guitar } : {});
  if (webAudioScheduling && playWebBuffer(FEEDBACK[kind], Date.now(), v)) return;
  try {
    const p = feedbackPlayer(kind);
    p.volume = v;
    Promise.resolve(p.seekTo(0))
      .catch(() => {})
      .then(() => p.play());
  } catch {
    // ignore
  }
}
