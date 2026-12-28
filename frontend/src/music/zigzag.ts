/**
 * S'exercer › Gamme en zigzag (FS-113): up one position, down the next, up the one after… The hand changes position on an
 * E string: at the top on the high e, up to the last note of the next position; at the bottom on the low E, up to the
 * last note that the next position has there. The way back is the exact mirror.
 */
import { linkedPositions, looped, type LinkedPosition, type PassageLine } from "./passages";
import { TUNING, cellKey, pcOf, type Formula, type PathStep } from "./theory";

/** The positions one can start from, along the neck: each has a next one that fits. */
export const zigzagStarts = (rootPc: number, formula: Formula, fretCount: number): LinkedPosition[] => linkedPositions(rootPc, fretCount, formula).slice(0, -1);

/** How many positions: two, three, or as far as the neck goes (0). */
export const ZIGZAG_COUNTS = [2, 3, 0];

const step = (string: number, fret: number): PathStep => ({ midi: TUNING[string] + fret, loc: { string, fret } });

/** The notes of a position in rising order, each pitch once (on the lower string). */
function ladder(p: LinkedPosition): PathStep[] {
  const out: PathStep[] = [];
  for (let s = 5; s >= 0; s--) for (const f of p.rows[s]) if (!out.length || TUNING[s] + f > out[out.length - 1].midi) out.push(step(s, f));
  return out;
}

/** From the start `from` (in `zigzagStarts`), over `count` positions — 0: as far as the neck goes — and back. */
export function zigzag(rootPc: number, formula: Formula, fretCount: number, from: number, count: number, repeat: boolean): PassageLine {
  const boxes = linkedPositions(rootPc, fretCount, formula).slice(from, count ? from + count : undefined);
  const pcs = new Set(formula.intervals.map((i) => pcOf(rootPc + i.semi)));
  const steps: PathStep[] = [];
  const at: number[] = [];
  const add = (k: number, notes: PathStep[]) => notes.forEach((n) => (steps.push(n), at.push(k)));
  /** Along one E string, after fret `a` up to fret `b`. */
  const along = (string: number, a: number, b: number) =>
    Array.from({ length: Math.max(0, b - a) }, (_, i) => a + 1 + i).filter((f) => pcs.has(pcOf(TUNING[string] + f))).map((f) => step(string, f));
  const last = () => steps[steps.length - 1];

  boxes.forEach((b, k) => {
    const notes = ladder(b);
    if (k === 0) return add(k, notes);
    if (k % 2 === 1) {
      const top = notes[notes.length - 1];
      add(k, along(0, last().loc!.fret, top.loc!.fret));
      return add(k, notes.filter((n) => n.midi < last().midi).reverse());
    }
    add(k, along(5, last().loc!.fret, Math.max(...b.rows[5])));
    const reached = last().midi;
    add(k, notes.filter((n) => n.midi > reached));
  });
  const line: PassageLine = {
    steps: [...steps, ...[...steps].reverse().slice(1)],
    at: [...at, ...[...at].reverse().slice(1)],
    boxes,
    slides: [],
    turn: steps.length,
  };
  return repeat ? looped(line) : line;
}

/** A change of position: from the last note of one, along an E string, to where the line turns; `i`–`end`: its notes. */
export type Crossing = { string: number; from: number; to: number; i: number; end: number };
export function crossings(line: PassageLine): Crossing[] {
  const out: Crossing[] = [];
  for (let i = 1; i < line.steps.length; i++) {
    if (line.at[i] === line.at[i - 1]) continue;
    const { string, fret } = line.steps[i - 1].loc!;
    const dir = Math.sign(line.steps[i].loc!.fret - fret);
    let end = i;
    while (end + 1 < line.steps.length) {
      const next = line.steps[end + 1].loc!;
      if (next.string !== string || Math.sign(next.fret - line.steps[end].loc!.fret) !== dir) break;
      end++;
    }
    out.push({ string, from: fret, to: line.steps[end].loc!.fret, i, end });
  }
  return out;
}

/** What the neck shows at note `i`: the position played, up or down, and the way along the E string to the next one. */
export function zigzagView(line: PassageLine, i: number): { box: LinkedPosition; up: boolean; crossing: Crossing | null; cells: Set<string> } {
  const box = line.boxes[line.at[i]];
  const next = crossings(line).find((c) => c.end > i) ?? null;
  // In the last position the line first goes to its end: the way back is shown from there.
  const crossing = next && i < line.turn - 1 && next.i >= line.turn ? null : next;
  const cells = new Set<string>();
  box.rows.forEach((row, string) => row.forEach((fret) => cells.add(cellKey(string, fret))));
  // What is played in this position, the notes between two positions included (chromatic scale).
  line.steps.forEach((s, k) => line.at[k] === line.at[i] && cells.add(cellKey(s.loc!.string, s.loc!.fret)));
  if (crossing) line.steps.slice(crossing.i - 1, crossing.end + 1).forEach((s) => cells.add(cellKey(s.loc!.string, s.loc!.fret)));
  const after = line.steps[i + 1];
  return { box, up: after ? after.midi > line.steps[i].midi : i > 0 && line.steps[i].midi > line.steps[i - 1].midi, crossing, cells };
}
