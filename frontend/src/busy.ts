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

/** Busy as long as `on` is true (a sound being prepared). */
export function useBusyWhile(on: boolean) {
  useEffect(() => {
    if (!on) return;
    change(1);
    return () => change(-1);
  }, [on]);
}

type Job = { fn: () => void };
let give: ((job: Job) => void) | null = null;

/**
 * Runs a change that redraws a lot: the guitar is put on screen first, then the change is made and drawn, then the guitar
 * goes. A quick change never shows it (it fades in after a moment). Without the host (tests): at once.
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
  useBusyWhile(!!next);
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
