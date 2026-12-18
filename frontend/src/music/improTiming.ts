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

/**
 * The chords handed to the groove: an even number of bars, for its phrases (an odd progression doubles its last chord).
 * `lens`: each chord's length in bars (FS-86: ½ in the blues); absent, one bar each.
 */
export const grooveSteps = (n: number, lens?: number[]): number[] => {
  const bars = lens ? lens.reduce((t, l) => t + l, 0) : n;
  return Math.round(bars) % 2 ? [...Array(n).keys(), n - 1] : [...Array(n).keys()];
};

/** Each chord's beats as heard: its length in bars × the bars chosen per chord × the beats of a bar (FS-86). */
export const chordBeats = (lens: number[], bars: number, barBeats: number): number[] => lens.map((l) => l * bars * barBeats);

/**
 * The anticipation of a chord shorter than a bar of the grid (half a bar in the blues): at most its beats minus one —
 * otherwise « 1 mesure » would show the next chord for the whole of it. A chord of a bar or more keeps the choice.
 */
export const anticFor = (anticBeats: number, heard: number, len: number): number => (len < 1 ? Math.min(anticBeats, Math.max(1, heard - 1)) : anticBeats);

/**
 * Beats left in the chord heard (this beat included), from the groove's callback: step `k` of `steps`, beat `b` of the
 * step (undefined during the count-in: 99, nothing to anticipate). The doubled last chord is one chord twice as long:
 * its first copy has its own beats and the second's left.
 */
export function beatsLeftFromGroove(k: number, b: number | undefined, steps: number[], n: number, heard: number | number[]): number {
  if (b === undefined) return 99;
  const h = typeof heard === "number" ? heard : heard[steps[k]]; // each chord its own beats (FS-86)
  const firstCopy = steps.length !== n && k === steps.length - 2;
  return h - b + (firstCopy ? h : 0);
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

/** Without a groove (the pad), chords of different lengths (FS-86): the chord playing and its beats left at `t` ms. */
export function beatsLeftFromPadBeats(t: number, beatMs: number, beats: number[]): { i: number; left: number } {
  let start = 0;
  for (let i = 0; i < beats.length; i++) {
    const end = start + beats[i] * beatMs;
    if (t < end || i === beats.length - 1) return { i, left: Math.max(1, beats[i] - Math.floor((t - start) / beatMs)) };
    start = end;
  }
  return { i: 0, left: beats[0] ?? 0 };
}

/**
 * How far ahead of the sound Impro shows the chord (its scale, its target notes): the screen is refreshed every 100 ms
 * and drawing takes a moment, so a chord shown « on the beat » appeared after its root in the bass. A quarter of a
 * second ahead, the next scale is there just before the change.
 */
export const SCALE_LEAD_MS = 250;

/**
 * The chord to show, `lead` beats ahead of `pos` (beats heard since chord `from` started): its index in `beats` (each
 * chord's beats, the whole progression) and the beat within it. Past the end: the first chord if it loops (a loop
 * always restarts at the top), else the last one to its end.
 */
export function chordAt(pos: number, beats: number[], from: number, lead: number, loop: boolean): { i: number; beat: number } {
  const total = beats.slice(from).reduce((t, b) => t + b, 0);
  let p = pos + lead;
  let first = from;
  if (p >= total) {
    if (loop) {
      p -= total;
      first = 0;
    } else p = total - 1e-6;
  }
  let start = 0;
  for (let i = first; i < beats.length; i++) {
    if (p < start + beats[i] || i === beats.length - 1) return { i, beat: Math.floor(p - start) };
    start += beats[i];
  }
  return { i: first, beat: 0 };
}
