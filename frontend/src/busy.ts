/**
 * « Un instant… »: what takes time (a new key on a whole-neck exercise, a card that opens, a sound being mixed) says so,
 * and the guitar plays meanwhile (src/components/GuitarLoader.tsx).
 */
import { startTransition, useEffect, useState, useSyncExternalStore } from "react";

let waits = 0;
const listeners = new Set<() => void>();
const change = (d: number) => {
  waits += d;
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
/** Something is being prepared. */
export const useBusy = () => useSyncExternalStore(subscribe, () => waits > 0, () => false);

/** Once shown, how long the guitar stays at least: a card, a key or a scale; a sound (it must not hide the first notes). */
export const HOLD_MS = 1000;
export const SOUND_HOLD_MS = 500;

/** Shows the guitar; the function returned takes it away, not before `min` ms. */
function show(min: number): () => void {
  const since = Date.now();
  change(1);
  return () => {
    const left = min - (Date.now() - since);
    if (left > 0) setTimeout(() => change(-1), left);
    else change(-1);
  };
}

/**
 * Busy as long as `on` is true (a sound being prepared). `after`: only if it lasts longer than that — where the sound is
 * nearly always ready.
 */
export function useBusyWhile(on: boolean, after = 0) {
  useEffect(() => {
    if (!on) return;
    if (!after) return show(SOUND_HOLD_MS);
    let hide: (() => void) | null = null;
    const id = setTimeout(() => (hide = show(SOUND_HOLD_MS)), after);
    return () => {
      clearTimeout(id);
      hide?.();
    };
  }, [on, after]);
}

type Job = { fn: () => void };
let give: ((job: Job) => void) | null = null;

/**
 * Runs a change that redraws a lot: the guitar is put on screen first, then the change is made and drawn, then the guitar
 * goes — after a second at least, over the new screen, which already answers. Without the host (tests): at once.
 */
export function busily(fn: () => void) {
  if (give) give({ fn });
  else fn();
}

/** Once, at the root of the app. */
export function useBusyHost() {
  const [jobs, setJobs] = useState<Job[]>([]);
  useEffect(() => {
    give = (job) => setJobs((l) => [...l, job]);
    return () => {
      give = null;
    };
  }, []);
  const next = jobs[0];
  const waiting = !!next;
  useEffect(() => (waiting ? show(HOLD_MS) : undefined), [waiting]);
  useEffect(() => {
    if (!next) return;
    // Two frames: the guitar is drawn before the thread is taken.
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => {
        // In one go with the change itself: the job leaves the list when the new screen is drawn.
        startTransition(() => {
          next.fn();
          setJobs((l) => l.filter((j) => j !== next));
        });
      });
    });
    return () => cancelAnimationFrame(id);
  }, [next]);
}
