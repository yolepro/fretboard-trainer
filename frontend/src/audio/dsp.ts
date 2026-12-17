/**
 * Small signal tools for the sounds mixed ahead (backing.ts): filters (RBJ biquads, applied in place) and a seeded
 * random generator — the « human » touches of a groove are the same each time it is mixed.
 */

export type Peak = [freq: number, gainDb: number, q?: number];
export type Tone = { lp?: number; hp?: number; peaks?: Peak[] };

type Coefs = [number, number, number, number, number];
function coefs(type: "lp" | "hp" | "peak" | "bp", f: number, q: number, rate: number, gainDb = 0): Coefs {
  const w = (2 * Math.PI * Math.min(f, rate * 0.45)) / rate;
  const cw = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
  if (type === "lp") [b0, b1, b2, a0, a1, a2] = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2, 1 + al, -2 * cw, 1 - al];
  else if (type === "hp") [b0, b1, b2, a0, a1, a2] = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2, 1 + al, -2 * cw, 1 - al];
  else if (type === "bp") [b0, b1, b2, a0, a1, a2] = [al, 0, -al, 1 + al, -2 * cw, 1 - al];
  else {
    const A = Math.pow(10, gainDb / 40);
    [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * cw, 1 - al * A, 1 + al / A, -2 * cw, 1 - al / A];
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/** Filters `x` in place. */
export function biquad(x: Float32Array, type: "lp" | "hp" | "peak" | "bp", f: number, q: number, rate: number, gainDb = 0): Float32Array {
  const [b0, b1, b2, a1, a2] = coefs(type, f, q, rate, gainDb);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}

/** Applies a tone (low-pass, high-pass, bell boosts or cuts) in place. */
export function applyTone(x: Float32Array, t: Tone | undefined, rate: number): Float32Array {
  if (!t) return x;
  if (t.hp) biquad(x, "hp", t.hp, 0.6, rate);
  for (const [f, g, q] of t.peaks ?? []) biquad(x, "peak", f, q ?? 1, rate, g);
  if (t.lp && t.lp < rate * 0.45) biquad(x, "lp", t.lp, 0.6, rate);
  return x;
}

/** A seeded random generator (mulberry32): numbers in [0, 1). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
