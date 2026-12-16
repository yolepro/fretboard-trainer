// Impro: time inside a chord — beats left, anticipation of the next chord, the progress bar. Pure functions, taken out of
// ImproScreen (1.134, TDD step 7) so that they are tested (the waltz bug of 1.132 lived here, in the screen).
import { PATTERNS, type GrooveId } from "@/src/audio/patterns";

/**
 * How long a chord lasts as heard: `bars` bars of the groove (a waltz plays each bar of 4 as a bar of 3), and the
 * anticipation in beats (`antic` 4 = « 1 mesure »: a bar as heard).
 */
export function chordTiming(bars: number, style: GrooveId | "none", antic: number): { barBeats: number; heard: number; anticBeats: number } {
  const barBeats = style === "none" ? 4 : PATTERNS[style].beatsPerBar;
  return { barBeats, heard: bars * barBeats, anticBeats: antic === 4 ? barBeats : antic };
}

/** The chords handed to the groove: an even number, for its phrases (an odd progression doubles its last chord). */
export const grooveSteps = (n: number): number[] => (n % 2 ? [...Array(n).keys(), n - 1] : [...Array(n).keys()]);

/**
 * Beats left in the chord heard (this beat included), from the groove's callback: step `k` of `steps`, beat `b` of the
 * step (undefined during the count-in: 99, nothing to anticipate). The doubled last chord is one chord twice as long:
 * its first copy has its own beats and the second's left.
 */
export function beatsLeftFromGroove(k: number, b: number | undefined, steps: number[], n: number, heard: number): number {
  if (b === undefined) return 99;
  const firstCopy = steps.length !== n && k === steps.length - 2;
  return heard - b + (firstCopy ? heard : 0);
}

/** Without a groove (the pad): the chord playing and its beats left, from the time `t` (ms) into the audio. */
export function beatsLeftFromPad(t: number, segMs: number, beatMs: number, beatsPer: number, chords: number): { i: number; left: number } {
  const i = Math.min(chords - 1, Math.floor(t / segMs));
  return { i, left: beatsPer - Math.floor((t - i * segMs) / beatMs) };
}

/**
 * Whether the next chord is announced (its notes on the neck, dashed in the timeline): `left` beats at most of the chord
 * remain, playing or paused (the screen keeps what it showed), not during the count-in, and there is a next chord
 * (several chords; looping, or not the last one).
 */
export function anticipating(o: { playing: boolean; paused: boolean; counting: boolean; anticBeats: number; left: number; loop: boolean; at: number; n: number }): boolean {
  return (o.playing || o.paused) && !o.counting && o.anticBeats > 0 && o.left <= o.anticBeats && (o.loop || o.at < o.n - 1) && o.n > 1;
}

/** The progress bar of chord `i` in the timeline: full when played, filling beat by beat when on, else empty. */
export function progressWidth(i: number, at: number, on: boolean, left: number, heard: number): string {
  if (i < at) return "100%";
  return on && left <= heard ? `${((heard - left + 1) / heard) * 100}%` : "0%";
}
