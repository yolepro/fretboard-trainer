/**
 * S'exercer › Trouver les passages (FS-114): from one position of the major scale to the next by a slide.
 *
 * A passage is a string where the next position brings ONE new note: the last note of the string slides two frets up,
 * same finger (1→2, 4→5 or 5→6). On the way down it is the first note of the string that slides back (7→6, 3→2, 6→5).
 * On the other strings the next position brings two notes: nothing to slide to.
 *
 * The square: 7-1 on a string and 3-4 on the next one, side by side; it tells which position the hand is in.
 */
import { intervalScale } from "./exercises";
import { TUNING, pcOf, scaleBoxes, type Formula, type PathStep } from "./theory";
import { MAJOR } from "./triadPairs";

/** A position at one place of the neck: `pos` 0–4, `rows` the frets of each string (0 = high e), low to high. */
export type LinkedPosition = { pos: number; rows: number[][]; min: number; max: number };
export type Slide = { string: number; from: number; to: number };
/** The square: 7 at `fret` and 1 at `fret + 1` on `string`; 3 and 4 on the next string, `shift` frets further. */
export type Square = { string: number; fret: number; shift: number };

/** The key of the major scale the card plays: a mode has the passages of its major, only the start changes. */
export function passageScale(rootPc: number, scaleId: string): number {
  return intervalScale(rootPc, scaleId).rootPc;
}

/** Every position (of the major scale, or of `formula`) that fits whole on the neck, from the nut to the body: each one is followed by the next. */
export function linkedPositions(rootPc: number, fretCount: number, formula: Formula = MAJOR as Formula): LinkedPosition[] {
  const out: LinkedPosition[] = [];
  scaleBoxes(rootPc, formula, true).forEach((b, pos) => {
    const cells = [...b.cells!].map((k) => k.split(":").map(Number));
    for (const lift of [-12, 0, 12]) {
      const rows = TUNING.map((_, s) => cells.filter(([st]) => st === s).map(([, f]) => f + lift).sort((x, y) => x - y));
      const all = rows.flat();
      const min = Math.min(...all);
      const max = Math.max(...all);
      if (min >= 0 && max <= fretCount) out.push({ pos, rows, min, max });
    }
  });
  return out.sort((a, b) => a.rows[5][0] - b.rows[5][0] || a.min - b.min);
}

const added = (from: number[], to: number[]) => to.filter((f) => !from.includes(f));

/** The passages from position `a` up to the next one, `b`, low string first. */
export function passagesUp(a: LinkedPosition, b: LinkedPosition): Slide[] {
  return [5, 4, 3, 2, 1, 0].flatMap((string) => {
    const add = added(a.rows[string], b.rows[string]);
    return add.length === 1 ? [{ string, from: a.rows[string][a.rows[string].length - 1], to: add[0] }] : [];
  });
}

/** The passages from position `b` back down to `a`, low string first. */
export function passagesDown(a: LinkedPosition, b: LinkedPosition): Slide[] {
  return [5, 4, 3, 2, 1, 0].flatMap((string) => {
    const add = added(b.rows[string], a.rows[string]);
    return add.length === 1 ? [{ string, from: b.rows[string][0], to: add[0] }] : [];
  });
}

/** The squares of a position, low string first (always two). */
export function squares(rootPc: number, p: LinkedPosition): Square[] {
  const at = (string: number, semi: number) => p.rows[string].find((f) => pcOf(TUNING[string] + f - rootPc) === semi);
  return [5, 4, 3, 2, 1].flatMap((string) => {
    const [seven, one, three, four] = [at(string, 11), at(string, 0), at(string - 1, 4), at(string - 1, 5)];
    if (seven === undefined || one !== seven + 1 || three === undefined || four !== three + 1) return [];
    const shift = three - seven;
    return shift === 0 || shift === 1 ? [{ string, fret: seven, shift }] : [];
  });
}

/** The outline of a square drawn on two rows (x from–to of each, y of the three edges): straight, or in steps when shifted. */
export function squareOutline(q: { top: [number, number]; bottom: [number, number]; y0: number; y1: number; y2: number }): [number, number][] {
  const { top: [a, b], bottom: [c, d], y0, y1, y2 } = q;
  if (a === c && b === d) return [[a, y0], [b, y0], [b, y2], [a, y2]];
  return [[a, y0], [b, y0], [b, y1], [d, y1], [d, y2], [c, y2], [c, y1], [a, y1]];
}

const step = (string: number, fret: number): PathStep => ({ midi: TUNING[string] + fret, loc: { string, fret } });

/** A line played across positions: `at[i]` is the position (in `boxes`) of note i, `slides` the notes reached by a slide,
 * `turn` the first note of the way down. */
export type PassageLine = { steps: PathStep[]; boxes: LinkedPosition[]; at: number[]; slides: number[]; turn: number };

/** Two neighbouring positions with the slides of the round trip: 5→6 going up, 7→6 coming back on the string above. */
export type PairRoute = { from: LinkedPosition; to: LinkedPosition; up: Slide; down: Slide };
export function pairRoutes(rootPc: number, fretCount: number): PairRoute[] {
  const all = linkedPositions(rootPc, fretCount);
  const deg = (s: Slide) => pcOf(TUNING[s.string] + s.from - rootPc);
  return all.slice(0, -1).flatMap((from, i) => {
    const to = all[i + 1];
    const downs = passagesDown(from, to).filter((d) => deg(d) === 11 && d.to >= 1); // no slide onto an open string
    for (const up of passagesUp(from, to)) {
      const down = deg(up) === 7 ? downs.find((d) => d.string === up.string - 1) : undefined;
      if (down) return [{ from, to, up, down }];
    }
    return [];
  });
}

/** In a loop the last note, the same as the first, is not played: the next pass brings it. */
export const looped = (line: PassageLine): PassageLine => ({ ...line, steps: line.steps.slice(0, -1), at: line.at.slice(0, -1) });

/**
 * Exercise 1: up the first position to the 5, slide to the 6, up to the end of the second; back down to the 7, slide to
 * the 6 (under the square) and down to the first note. In a loop (`repeat`) that first note is not played twice.
 */
export function roundTrip({ from, to, up, down }: PairRoute, repeat: boolean): PassageLine {
  const line: PassageLine = { steps: [], boxes: [from, to], at: [], slides: [], turn: 0 };
  const add = (box: number, string: number, frets: number[]) => frets.forEach((f) => (line.steps.push(step(string, f)), line.at.push(box)));
  const slide = (box: number, s: Slide) => (line.slides.push(line.steps.length), add(box, s.string, [s.to]));
  for (let s = 5; s >= up.string; s--) add(0, s, from.rows[s]);
  slide(1, up);
  for (let s = up.string - 1; s >= 0; s--) add(1, s, to.rows[s]);
  line.turn = line.steps.length;
  const back = (s: number) => [...to.rows[s]].reverse();
  for (let s = 0; s <= down.string; s++) add(1, s, s === 0 ? back(s).slice(1) : back(s)); // the top note is played once
  slide(0, down);
  for (let s = down.string + 1; s <= 5; s++) add(0, s, [...from.rows[s]].reverse());
  return repeat ? looped(line) : line;
}

/** Exercise 2: the two ways over the whole neck, by the slide they repeat every two strings. */
export const NECK_ROUTES = [
  { id: "4-5", start: 4 }, // position 5: 6 7 1 · 2 3 4, slide to the 5
  { id: "5-6", start: 0 }, // position 1: 7 1 2 · 3 4 5, slide to the 6
] as const;
export type NeckRouteId = (typeof NECK_ROUTES)[number]["id"];

/**
 * Two strings, a slide, two strings, a slide… from the low E to the high e, then back to the first note the same way:
 * 5 4 3, slide to the 2, 1 7 6 (route 4-5) or 5 4 3, 2 1 7, slide to the 6 (route 5-6, whose last slide up is first
 * played backwards). Null where the neck is too short.
 */
export function neckRoute(rootPc: number, id: NeckRouteId, fretCount: number, repeat: boolean): PassageLine | null {
  const start = NECK_ROUTES.find((r) => r.id === id)!.start;
  // The last position is only reached by its slide: it may run past the end of the neck.
  const all = linkedPositions(rootPc, fretCount + 5);
  const first = all.findIndex((b) => b.pos === start);
  const boxes = all.slice(first, first + 4);
  if (first < 0 || boxes.length < 4) return null;
  const line: PassageLine = { steps: [], boxes, at: [], slides: [], turn: 0 };
  const add = (k: number, string: number, frets: number[]) => frets.forEach((f) => (line.steps.push(step(string, f)), line.at.push(k)));
  // Onto an open string there is nothing to slide to: the note is just played.
  const slideTo = (k: number, string: number, fret: number) => (fret > 0 && line.slides.push(line.steps.length), add(k, string, [fret]));

  [4, 2, 0].forEach((string, k) => {
    add(k, string + 1, boxes[k].rows[string + 1]);
    add(k, string, boxes[k].rows[string]);
    slideTo(k + 1, string, passagesUp(boxes[k], boxes[k + 1]).find((p) => p.string === string)!.to);
  });
  line.turn = line.steps.length;

  let box = 3; // the position the hand is in; the top note is already played
  let left = boxes[3].rows[0].filter((f) => f < line.steps[line.turn - 1].loc!.fret).reverse(); // what is left on the string
  for (let string = 0; string <= 5; string++) {
    if (string > 0) left = [...boxes[box].rows[string]].reverse();
    const down = box > 0 ? passagesDown(boxes[box - 1], boxes[box]).find((p) => p.string === string && (id === "4-5" ? isDegree(rootPc, p, 4) : isDegree(rootPc, p, 11))) : undefined;
    if (id === "5-6" && string === 0) {
      // The top 6 slides back to the 5, then the rest of the position below.
      box = 2;
      const five = line.steps[line.turn - 2].loc!.fret;
      slideTo(box, 0, five);
      add(box, 0, boxes[box].rows[0].filter((f) => f < five).reverse());
      continue;
    }
    add(box, string, left);
    if (down) slideTo(--box, string, down.to);
  }
  if (line.steps.some((s) => s.loc!.fret > fretCount)) return null;
  return repeat ? looped(line) : line;
}

/** The slide starts on this note (half steps above the tonic). */
const isDegree = (rootPc: number, s: Slide, semi: number) => pcOf(TUNING[s.string] + s.from - rootPc) === semi;

/**
 * Théorie: position `pos` (0–4) with its slides to the next one or, `back`, the next one with its slides back to it —
 * where every note is fretted.
 */
export function pairDiagram(rootPc: number, pos: number, back: boolean): { position: LinkedPosition; slides: Slide[] } {
  const all = linkedPositions(rootPc, 24);
  const i = all.findIndex((b, k) => b.pos === pos && b.min >= 1 && k + 1 < all.length);
  const [low, high] = [all[i], all[i + 1]];
  return back ? { position: high, slides: passagesDown(low, high) } : { position: low, slides: passagesUp(low, high) };
}

export const sameSlide = (a: Slide, b: Slide) => a.string === b.string && a.from === b.from && a.to === b.to;

/** The slides of a line, as drawn on the neck. */
export const lineSlides = (line: PassageLine): Slide[] =>
  line.slides.map((i) => ({ string: line.steps[i].loc!.string, from: line.steps[i - 1].loc!.fret, to: line.steps[i].loc!.fret }));
