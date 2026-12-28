/**
 * The best tempos held in S'exercer (M5), one per card, key and pace: « scale|0|n » (n: normal, s: slow). Gamme par
 * intervalles adds its interval: « scale-intervals|0|n|sixths ».
 */
export type Records = Record<string, number>;

const MERGED: Record<string, string> = { thirds: "scale-intervals", "thirds-h": "intervals-h" };

/** 1.156: the two cards of thirds joined Gamme par intervalles; their tempos follow, the faster one stays. */
export function mergeThirds(records: Records): Records {
  const out: Records = {};
  for (const [key, bpm] of Object.entries(records)) {
    const [card, ...rest] = key.split("|");
    const k = MERGED[card] ? [MERGED[card], ...rest, "thirds"].join("|") : key;
    out[k] = Math.max(out[k] ?? 0, bpm);
  }
  return out;
}

/** The card's best tempo in a key, whatever the interval: the normal pace, else the slow one. */
export function bestRecord(records: Records, card: string, pc: number): number | null {
  for (const pace of ["n", "s"]) {
    const key = `${card}|${pc}|${pace}`;
    const all = Object.keys(records).filter((k) => k === key || k.startsWith(`${key}|`)).map((k) => records[k]);
    if (all.length) return Math.max(...all);
  }
  return null;
}
