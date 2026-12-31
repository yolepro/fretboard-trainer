/**
 * Mon parcours: the sound of a step done, and of a level finished. Played by the app's guitar, in the key of what is
 * being played: a step is often done while the music goes on. The notes are pure (jingle.test.ts).
 */
import { playChordNotes, type ChordNote } from "@/src/audio/sampler";
import { isSong, okTweaks, songSettings, type SongTweaks } from "@/src/music/songs";
import type { PathStep } from "@/src/path/levels";
import { SHARED, readPref } from "@/src/prefs";

const LOW = 43; // the root is here at the lowest: everything fits in the guitar's recordings
const rootOf = (key: number) => LOW + ((key - LOW + 120) % 12);

/** Root, 5th, octave, 5th: in tune over any chord of the key, major or minor. */
export const stepJingle = (key: number): ChordNote[] => [0, 7, 12, 19].map((d, i) => ({ midi: rootOf(key) + d, at: i * 95, gain: 0.75 + i * 0.08 }));

/** A major arpeggio going up, then the whole chord, strummed. */
export function levelJingle(key: number): ChordNote[] {
  const chord = [0, 7, 12, 16, 19].map((d) => rootOf(key) + d);
  return [...chord.map((midi, i) => ({ midi, at: i * 120, gain: 0.7 })), ...chord.map((midi, i) => ({ midi, at: 780 + i * 28, gain: 1 }))];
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

export const playStepJingle = (s: PathStep, volume: number) => playChordNotes(stepJingle(stepKey(s)), volume, true); // what rings goes on
export const playLevelJingle = (s: PathStep | undefined, volume: number) => playChordNotes(levelJingle(stepKey(s)), volume);
