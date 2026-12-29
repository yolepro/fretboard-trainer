/**
 * Long calculations (mixing a sound) cut into short slices: between two slices the app draws and answers the finger.
 * The work is a generator that yields at every point where it can be cut.
 */
export type Work<T> = Generator<void, T, void>;

/** All at once (tests, or when nothing else has to run). */
export function runNow<T>(work: Work<T>): T {
  for (;;) {
    const s = work.next();
    if (s.done) return s.value;
  }
}

/** By slices of about `sliceMs`; null when `alive` says it is no longer needed. */
export async function runInSlices<T>(work: Work<T>, alive: () => boolean, sliceMs = 8): Promise<T | null> {
  for (;;) {
    if (!alive()) return null;
    const t0 = Date.now();
    do {
      const s = work.next();
      if (s.done) return s.value;
    } while (Date.now() - t0 < sliceMs);
    await new Promise((res) => setTimeout(res, 0));
  }
}

/**
 * One work per key at a time, shared by all who want it; it stops when nobody wants it any more. `keep` puts the result
 * away; `take()` gives the promise, `drop()` says « no longer needed ».
 */
export function sharedJobs<T>(sliceMs = 8) {
  const jobs = new Map<string, { wanted: number; result: Promise<T | null> }>();
  return (key: string, start: () => Work<T>, keep: (v: T) => void): { result: Promise<T | null>; drop: () => void } => {
    let job = jobs.get(key);
    if (!job) {
      const j = { wanted: 0, result: Promise.resolve(null) as Promise<T | null> };
      jobs.set(key, j);
      const done = () => {
        if (jobs.get(key) === j) jobs.delete(key);
      };
      // Started a moment later: whoever asked for it has said so by then.
      j.result = Promise.resolve()
        .then(() => runInSlices(start(), () => j.wanted > 0, sliceMs))
        .then(
          (v) => {
            done();
            if (v !== null) keep(v);
            return v;
          },
          () => {
            done();
            return null; // the caller falls back to the live sampler
          },
        );
      job = j;
    }
    const mine = job;
    mine.wanted++;
    let dropped = false;
    return {
      result: mine.result,
      drop: () => {
        if (dropped) return;
        dropped = true;
        mine.wanted--;
        if (mine.wanted <= 0 && jobs.get(key) === mine) jobs.delete(key); // asked again later: a new work, not this one stopping
      },
    };
  };
}
