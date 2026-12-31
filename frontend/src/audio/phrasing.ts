/**
 * The jazz guitar, « Phrasé »: comping as a guitarist phrases it (the user's mock-up of 31/12/2026). Chords of 4 or 5
 * notes really playable on the neck, always with the 3rd and the 7th, each moving as little as it can from the one
 * before while the top voice draws a slow line; two-bar phrases that never come back right away, few notes or many,
 * with a push at the end of every 8 bars; short, held, brushed strokes and half-step approaches.
 * Pure and seeded (the same progression always sounds the same): phrasing.test.ts.
 */
import { seeded } from "@/src/audio/dsp";
import type { ImproChord } from "@/src/music/impro";
import { pcOf } from "@/src/music/theory";

/** short: a stab · held: rings · ghost: barely brushed · approach: the next chord, a half step off. */
export type Touch = "short" | "held" | "ghost" | "approach";
/** `at`, `len`: beats from the chord's start, the « and » written at 2/3 (before 0: struck just before its bar). */
export type Stroke = { at: number; len: number; touch: Touch; notes: number[]; gain: number; soft?: boolean };
type Voicing = { notes: number[]; cost: number };

const LOW_TO_HIGH = [40, 45, 50, 55, 59, 64];
/** The strings of a chord (from the low E), and how much each shape is to be avoided. */
const SHAPES: [number[], number][] = [
  [[0, 2, 3, 4], 0],
  [[1, 2, 3, 4], 0],
  [[2, 3, 4, 5], 0.5],
  [[1, 2, 3, 4, 5], -0.8],
  [[0, 2, 3, 4, 5], -0.3],
];
const AND = 2 / 3;
/** An approach chord falls at most this long before its target. */
export const APPROACH_BEATS = AND;

/** The notes a chord may take, in semitones above its root: its own, and its scale's colours that do not rub. */
function tonesFor(c: ImproChord): { all: Set<number>; third: number; seventh: number; altered: boolean } {
  const rel = (pc: number) => pcOf(pc - c.root);
  const [third, fifth, seventh] = [rel(c.third), rel(c.fifth), rel(c.seventh)];
  const own = [0, third, fifth, seventh];
  const scale = c.scale.pcs.map(rel);
  const dominant = third === 4 && seventh === 10;
  const altered = dominant && scale.some((s) => s === 1 || s === 8);
  const colours = scale.filter((s) =>
    dominant ? s !== 5 && s !== 11 && !(altered && s === 7) : !own.some((o) => pcOf(o + 1) === s) && !(third === 3 && seventh === 10 && s === 9),
  );
  const all = new Set([...own.filter((o) => !(altered && o === 7)), ...colours]);
  return { all, third, seventh, altered };
}

const known = new Map<string, Voicing[]>();
/** Every way to play the chord: 4 frets, 4 fingers, the 3rd and the 7th, no ♭9 between two voices. */
export function phraseVoicings(c: ImproChord): Voicing[] {
  const { all, third, seventh, altered } = tonesFor(c);
  const key = `${c.root}:${third}:${seventh}:${[...all].sort((a, b) => a - b)}`;
  const had = known.get(key);
  if (had) return had;
  const tension = [1, 3, 8].filter((s) => all.has(s));
  const find = (strict: boolean) => {
    const out: Voicing[] = [];
    for (const [strings, shapeCost] of SHAPES)
      for (let pos = 1; pos <= 10; pos++) {
        const notes: number[] = [];
        const walk = (k: number) => {
          if (k === strings.length) {
            const cost = check(notes, strings, pos);
            if (cost !== null) out.push({ notes: notes.slice(), cost: cost + shapeCost });
            return;
          }
          for (let f = pos; f < pos + 4; f++) {
            const m = LOW_TO_HIGH[strings[k]] + f;
            if (!all.has(pcOf(m - c.root)) || (k ? m <= notes[k - 1] || (k === 1 && m - notes[0] < 3) : m < 43)) continue;
            if (notes.some((n) => m - n > 1 && (m - n) % 12 === 1)) continue; // a ♭9 rubbing
            notes.push(m);
            walk(k + 1);
            notes.pop();
          }
        };
        walk(0);
      }
    return out;
    function check(v: number[], strs: number[], pos: number): number | null {
      const pcs = v.map((m) => pcOf(m - c.root));
      if (!pcs.includes(third) || !pcs.includes(seventh)) return null;
      if (strict && altered && tension.length && !pcs.some((p) => tension.includes(p))) return null;
      if (v[v.length - 1] > 72 || v[v.length - 1] < 59) return null;
      let halves = 0;
      for (let i = 1; i < v.length; i++) {
        const d = v[i] - v[i - 1];
        if (d === 1 && (++halves > 1 || v[i - 1] < 55)) return null;
      }
      const frets = v.map((m, i) => m - LOW_TO_HIGH[strs[i]]);
      const low = Math.min(...frets);
      const fingers = frets.filter((f) => f === low).length > 1 ? new Set(frets).size : frets.length; // a barre
      if (fingers > 4 || new Set(pcs).size < pcs.length - 1) return null;
      return (pcs.slice(1).includes(0) ? 0.9 : 0) + ([0, 7, 3, 4, 10].includes(pcs[0]) ? 0 : 0.8) + 0.15 * Math.max(0, pos - 7);
    }
  };
  let out = find(true);
  if (!out.length) out = find(false);
  known.set(key, out);
  return out;
}

/** The voicing that moves least from `prev` and brings the top voice near `top`. */
function choose(c: ImproChord, prev: number[] | null, top: number, rnd: () => number, most = 5): number[] {
  let best: number[] = [];
  let bestCost = Infinity;
  for (const { notes: v, cost } of phraseVoicings(c)) {
    if (v.length > most) continue;
    let k = cost + Math.abs(v[v.length - 1] - top) * 0.45 + rnd() * 0.9;
    if (prev) {
      let move = 0;
      for (const a of v) move += Math.min(...prev.map((b) => Math.abs(a - b)));
      k += (move / v.length) * 1.5 + Math.abs(v[0] - prev[0]) * 0.12;
      if (v[v.length - 1] === prev[prev.length - 1]) k += v.join() === prev.join() ? 6 : 0.8;
    }
    if (k < bestCost) [best, bestCost] = [v, k];
  }
  return best;
}

/** A phrase: 2 bars, « beat + touch » (s short, h held, g ghost, a approach); « + » after the beat: its « and ». */
const FEW = ["1+s 3+h", "0h 5+s", "1+h 5+s 7+s", "2+s 3+h 7+s", "0s 3+h 6+s", "1g 1+h 5+h"];
const USUAL = [
  "0s 1+h 3+s 5+s 7+h", "1+s 2+s 3+h 6s 7+s", "0+s 1+h 3+s 5g 5+h", "0h 2+g 3a 3+h 6+s 7+s",
  "1+s 3+s 4+s 5+h 7+s", "0s 1g 1+s 3+h 5+s 6+h", "1+h 3+s 5+s 7a 7+h", "0h 2+s 4+s 5+h 7+s",
];
const PUSH = ["0s 1+s 2+s 3+h 5s 5+s 7a 7+h", "0+s 1+s 3a 3+h 5+s 6+s 7+h", "0s 1s 1+h 3+s 4+s 5+s 6+g 7+h", "1+s 2s 2+h 4+s 5+h 7a 7+h"];
/** How much it plays, phrase after phrase: 32 bars. */
const ARC = [FEW, USUAL, FEW, PUSH, USUAL, FEW, USUAL, PUSH, FEW, USUAL, USUAL, PUSH, USUAL, USUAL, FEW, PUSH];
const TOUCH: Record<string, Touch> = { s: "short", h: "held", g: "ghost", a: "approach" };
const LEVEL: Record<Touch, number> = { short: 1, held: 0.97, ghost: 0.22, approach: 0.71 };

/** The first chord heard: a stroke meant just before its bar falls on the 1, instead of one written there. */
export function fromTheOne(strokes: Stroke[] | undefined): Stroke[] | undefined {
  if (!strokes?.length || strokes[0].at >= 0) return strokes;
  const [first, ...rest] = strokes;
  return [{ ...first, at: 0, len: Math.max(0.3, first.len + first.at) }, ...rest.filter((s) => s.at > 0.1)];
}

/** Moves the « and »s to where the swing puts them at this tempo (`ratio`); each stroke keeps its end. */
export function swingStrokes(strokes: Stroke[], ratio: number): Stroke[] {
  return strokes.map((s) => (Math.abs(s.at - Math.floor(s.at) - AND) > 0.01 ? s : { ...s, at: Math.floor(s.at) + ratio, len: Math.max(0.05, s.len + AND - ratio) }));
}

/** The strokes of each chord of a progression in 4/4 (`beats`: how long each lasts). */
export function phraseStrokes(chords: ImproChord[], beats: number[]): Stroke[][] {
  const starts: number[] = [];
  let total = 0;
  beats.forEach((b) => {
    starts.push(total);
    total += b;
  });
  const rnd = seeded(total * 977 + chords.reduce((t, c, i) => t + c.root * (i + 3), 0));
  const chordAt = (t: number) => {
    let i = starts.length - 1;
    while (i > 0 && starts[i] > t + 1e-6) i--;
    return i;
  };
  // The attacks: the phrases one after the other.
  const all: { at: number; touch: Touch; chord: number; soft?: boolean }[] = [];
  const recent: string[] = [];
  for (let p = 0; p * 8 < total; p++) {
    const pool = ARC[p % ARC.length];
    const fresh = pool.filter((x) => !recent.slice(-5).includes(x));
    const from = fresh.length ? fresh : pool.filter((x) => x !== recent[recent.length - 1]);
    const phrase = from[Math.floor(rnd() * from.length)];
    recent.push(phrase);
    for (const s of phrase.split(" ")) {
      const and = s.includes("+");
      const beat = p * 8 + parseInt(s, 10);
      if (beat >= total) continue;
      // On the « and » just before a change: the chord that comes.
      const chord = and && beat + 1 < total ? chordAt(beat + 1) : chordAt(beat);
      all.push({ at: beat + (and ? AND : 0), touch: TOUCH[s[s.length - 1]], chord, ...(pool === FEW ? { soft: true } : {}) });
    }
  }
  // Every chord is heard: one the phrases leave out is struck on its first beat.
  starts.forEach((s, chord) => {
    if (!all.some((h) => h.chord === chord && (h.touch === "short" || h.touch === "held"))) all.push({ at: s, touch: "short", chord });
  });
  all.sort((a, b) => a.at - b.at);
  const hits = all.filter((h, i) => !(i + 1 < all.length && Math.abs(all[i + 1].at - h.at) < 1e-6)); // two at once: one
  // Their notes.
  const top = (t: number) => 66 + 2.8 * Math.sin((2 * Math.PI * t) / 128 - 0.6) + 1.6 * Math.sin((2 * Math.PI * t) / 44);
  let prev: number[] | null = null;
  let prevChord = -1;
  const notes: (number[] | null)[] = hits.map((h) => {
    if (h.touch === "approach") return null;
    const v = h.touch === "ghost" && prev && prevChord === h.chord ? prev : choose(chords[h.chord], prev, top(h.at), rnd);
    prev = v;
    prevChord = h.chord;
    return v;
  });
  const out: Stroke[][] = beats.map(() => []);
  hits.forEach((h, i) => {
    let n = notes[i];
    let touch = h.touch;
    if (!n) {
      const target = notes[i + 1];
      if (target && hits[i + 1].at - h.at <= APPROACH_BEATS + 1e-6) {
        const d = rnd() < 0.6 ? 1 : -1;
        n = target.map((m) => m + d);
      } else {
        touch = "short"; // nothing right after it to lead to
        n = choose(chords[h.chord], prev, top(h.at), rnd);
      }
    }
    const next = hits[i + 1]?.at ?? total;
    const want = touch === "held" ? 1.4 + rnd() * 1.4 : touch === "short" ? 0.42 + rnd() * 0.16 : touch === "approach" ? 0.6 : 0.15;
    out[h.chord].push({ at: h.at - starts[h.chord], len: Math.min(want, next - h.at), touch, notes: n, gain: LEVEL[touch] * (0.9 + rnd() * 0.2), ...(h.soft ? { soft: true } : {}) });
  });
  return out;
}

/**
 * The bossa guitar: 2 bars in eighths. h: the chord, held to the next stroke · s: a short chord · t: a tap, the
 * strings muted · « . »: nothing (the chord rings, or silence). Never on the 4 itself.
 */
const B_FEW = ["...h...s|........", "h....s..|...h....", "h.......|.....s.h", "...h....|..h..s.t", "h..h....|.....h.."];
const B_USUAL = ["h..h.s.h|...h.s.t", "stst.h.t|...s.h.h", "h....s.h|tts..h.t", "sststh.t|h..h...h", "...sth.t|st.sth.h", "tsh..s.t|h....h.h", "s.sh.s.h|...sth.t", "h..h...t|sststs.h"];
const B_PUSH = ["sstsss.h|..ssth.h", "stsssh.t|sstsss.h", "sttssh.h|.tsssh.h"];
const B_ARC = [B_USUAL, B_FEW, B_USUAL, B_PUSH, B_USUAL, B_USUAL, B_FEW, B_PUSH];

/** The strokes of each chord of a progression, bossa nova: four notes, one a finger, one position per chord (another every 2 bars at most), the
 * rhythm always on the move, the next chord often struck an eighth early. */
export function bossaStrokes(chords: ImproChord[], beats: number[]): Stroke[][] {
  const starts: number[] = [];
  let total = 0;
  beats.forEach((b) => {
    starts.push(total);
    total += b;
  });
  const rnd = seeded(total * 613 + chords.reduce((t, c, i) => t + c.root * (i + 5), 0));
  const chordAt = (t: number) => {
    let i = starts.length - 1;
    while (i > 0 && starts[i] > t + 1e-6) i--;
    return i;
  };
  const all: { at: number; kind: string; chord: number }[] = [];
  const recent: string[] = [];
  for (let p = 0; p * 8 < total; p++) {
    const pool = B_ARC[p % B_ARC.length];
    const fresh = pool.filter((x) => !recent.slice(-5).includes(x));
    const from = fresh.length ? fresh : pool.filter((x) => x !== recent[recent.length - 1]);
    const phrase = from[Math.floor(rnd() * from.length)];
    recent.push(phrase);
    phrase.replace("|", "").split("").forEach((kind, e) => {
      const at = p * 8 + e / 2;
      if (kind === "." || at >= total) return;
      all.push({ at, kind, chord: chordAt(e % 2 && at + 0.5 < total ? at + 0.5 : at) });
    });
  }
  starts.forEach((s, chord) => {
    if (all.some((h) => h.chord === chord && h.kind !== "t")) return;
    const there = all.find((h) => Math.abs(h.at - s) < 1e-6);
    if (there) there.kind = "h";
    else all.push({ at: s, kind: "h", chord });
  });
  all.sort((a, b) => a.at - b.at);
  const out: Stroke[][] = beats.map(() => []);
  let prev: number[] | null = null;
  let heldBy = -1; // the chord of `prev`
  let since = 0;
  all.forEach((h, i) => {
    if (h.chord !== heldBy || (h.at - since >= 8 && h.kind !== "t")) {
      prev = choose(chords[h.chord], prev, 67 + 1.5 * Math.sin((2 * Math.PI * h.at) / 64), rnd, 4);
      heldBy = h.chord;
      since = h.at;
    }
    const next = all[i + 1]?.at ?? total;
    const tap = h.kind === "t";
    const len = Math.min(tap ? 0.15 : h.kind === "s" ? 0.49 : 2.6, next - h.at);
    out[h.chord].push({ at: h.at - starts[h.chord], len, touch: tap ? "ghost" : h.kind === "s" ? "short" : "held", notes: prev!, gain: (tap ? 0.4 : 0.92) * (0.95 + rnd() * 0.1) });
  });
  return out;
}
