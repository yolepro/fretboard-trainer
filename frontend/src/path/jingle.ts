/**
 * Mon parcours: the sound of a step done, and of a level finished. Played by the app's guitar, in the key of what is
 * being played: a step is often done while the music goes on. The notes are pure (jingle.test.ts).
 */
import { pluck, softPeaks } from "@/src/audio/band";
import { mixLevels } from "@/src/audio/mix";
import { playPads } from "@/src/audio/pad";
import { isSong, okTweaks, songSettings, type SongTweaks } from "@/src/music/songs";
import type { PathStep } from "@/src/path/levels";
import { SHARED, readPref } from "@/src/prefs";

const LOW = 43; // the root is here at the lowest: everything fits in the guitar's recordings
const rootOf = (key: number) => LOW + ((key - LOW + 120) % 12);
/** A note of the sound: when (ms), how loud, how long it rings. */
export type JingleNote = { midi: number; at: number; gain: number };

export const STEP_BEAT = 120; // ms between two notes of the step's sound
/** Root, 5th, 9th, 12th: fifths piled up, open and bright, in tune over a major or a minor chord (no 3rd, no 7th). */
export const stepJingle = (key: number): JingleNote[] => [0, 7, 14, 19].map((d, i) => ({ midi: rootOf(key) + d, at: i * STEP_BEAT, gain: 0.7 + i * 0.1 }));

export const LEVEL_BEAT = 130;
/** A major arpeggio with its 9th, even notes, then the whole chord on the beat. */
export function levelJingle(key: number): JingleNote[] {
  const notes = [0, 7, 12, 14, 16, 19].map((d) => rootOf(key) + d);
  return [...notes.map((midi, i) => ({ midi, at: i * LEVEL_BEAT, gain: 0.65 + i * 0.05 })), ...[0, 7, 12, 16, 19].map((d) => ({ midi: rootOf(key) + d, at: 8 * LEVEL_BEAT, gain: 0.8 }))];
}

const RATE = 22050;
/**
 * The notes in one sound, played by the classical guitar: each falls exactly on its sample. (Before, every note was
 * started by its own timer and player: on the phone they drifted from the beat.)
 */
export function renderJingle(notes: JingleNote[], ringMs: number): Float32Array {
  const ms = RATE / 1000;
  const end = Math.round((Math.max(...notes.map((n) => n.at)) + ringMs) * ms);
  const mix = new Float32Array(end);
  notes.forEach((n) => pluck(mix, RATE, "nylon", n.midi, { at: Math.round(n.at * ms), end, tau: 0.3, gain: n.gain * 1.6, firm: true, take: 0 }));
  const fade = Math.round(0.35 * RATE); // what still rings at the end dies away
  for (let i = 0; i < fade; i++) mix[end - 1 - i] *= i / fade;
  softPeaks(mix);
  return mix;
}

/** Over whatever is playing, which goes on. */
function play(notes: JingleNote[], ringMs: number, volume: number) {
  const mix = renderJingle(notes, ringMs);
  const g = Math.min(1, volume * mixLevels.guitar * 1.4);
  for (let i = 0; i < mix.length; i++) mix[i] *= g;
  playPads(mix, false, () => {}, RATE).catch(() => {});
}

/** The key the step is played in: its song's, else the working key. */
export function stepKey(s: PathStep | undefined): number {
  const prog = s?.open?.prefs?.find((p) => p.key === "prog.grid")?.value;
  if (typeof prog === "string" && isSong(prog)) {
    const kept = (readPref("impro", "songs") as Record<string, SongTweaks> | undefined)?.[prog];
    return songSettings(prog, kept && okTweaks(kept) ? kept : {}).key;
  }
  const key = readPref(SHARED, "key");
  return typeof key === "number" && key >= 0 && key < 12 ? key : 0;
}

export const playStepJingle = (s: PathStep, volume: number) => play(stepJingle(stepKey(s)), 1300, volume);
export const playLevelJingle = (s: PathStep | undefined, volume: number) => play(levelJingle(stepKey(s)), 2200, volume);
