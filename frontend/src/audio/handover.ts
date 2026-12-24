/**
 * From one sound to the next without breaking the rhythm (FS-103, « Un mode, un accord »): the one heard goes on to the
 * end of its bar while the next is prepared, then the next starts on the 1. Pure (no player here): handover.test.ts.
 */

/** What is heard: `positionMs` counts the count-in once, then the time in the loop (whole bars). */
type Heard = { positionMs: () => number; ended: () => boolean };
/** Its bars: `preMs`, the count-in before the first one. */
export type BarGrid = { preMs: number; barMs: number };

/** Milliseconds to the next bar line — during the count-in, to its end. */
export function untilBar(pos: number, preMs: number, barMs: number): number {
  if (pos < preMs) return preMs - pos;
  const into = (pos - preMs) % barMs;
  return into > 0 ? barMs - into : 0;
}

/**
 * Waits for the bar line, and comes back `lead` ms before it at most (the time the next sound needs to start): the
 * delay left. 0: nothing is heard any more, or the line has just gone by (the phone was busy). null: given up (`alive`).
 */
export async function handOver(old: Heard | null, grid: BarGrid, lead: number, alive: () => boolean): Promise<number | null> {
  let expected: number | null = null; // what should be left after the last wait
  while (alive()) {
    if (!old || old.ended()) return 0;
    const left = untilBar(old.positionMs(), grid.preMs, grid.barMs);
    if (left <= lead) return left;
    if (expected !== null && left > expected + grid.barMs / 2) return 0;
    const wait = left > 600 ? left - 500 : Math.max(1, left - lead); // aimed again when it is near
    expected = left - wait;
    await new Promise((r) => setTimeout(r, wait));
  }
  return null;
}
