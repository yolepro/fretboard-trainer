import { useState } from "react";

/**
 * The Pause of the playback screens (1.131, shared by Impro, Modes, Guides, Shells, Cadences, Harmonie).
 * Play while playing pauses: the screen keeps its chord, and Play goes on from it at once (no count-in).
 * Stop (shown while playing or paused) goes back to the start. Each screen keeps its own engine: it says how to stop
 * the sound (`stop`) and how to go back to the start (`reset`).
 *
 * In the screen's play():
 *   if (playing) return p.pause();
 *   const resume = p.resume(); // true: going on from a pause — skip the count-in
 * In ExerciseFrame's transport: `pause: { paused: p.paused, onStop: p.stopAll }`.
 */
export function usePause(stop: () => void, reset: () => void) {
  const [paused, setPaused] = useState(false);
  return {
    paused,
    /** Stops the sound, the screen stays where it is. */
    pause: () => {
      stop();
      setPaused(true);
    },
    /** Called when Play starts: true if it goes on from a pause (no count-in then). */
    resume: () => {
      const was = paused;
      setPaused(false);
      return was;
    },
    /** A setting changed, a chord picked by hand: not a pause any more (the next Play counts in). */
    clear: () => setPaused(false),
    /** Stop: the sound off, back to the start. */
    stopAll: () => {
      stop();
      setPaused(false);
      reset();
    },
  };
}
