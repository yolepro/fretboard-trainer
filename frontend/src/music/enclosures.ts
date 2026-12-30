/**
 * S'exercer › Gamme en enclosures: every note of a position is surrounded, from the highest to the lowest. For each
 * one: come down to a half step above it, skip to the next scale note under it, climb back to it by half steps.
 * After an exercise by Jared (Sound Guitar Lessons), https://youtu.be/-T-wnZUjP2g — our own code and texts.
 */
import { spellFormula, type Spelled } from "./score";
import { SCALES, TUNING, pcOf, type BoxWindow, type FretLoc, type Formula, type PathStep } from "./theory";

/** `targets`: the steps that land on a surrounded note. */
export type EnclosureLine = { steps: PathStep[]; targets: number[] };

/** The scales it makes sense for: seven notes (a pentatonic has gaps too wide to be surrounded). */
export const enclosureScales = () => SCALES.filter((s) => s.intervals.length === 7 && !s.special).map((s) => s.id);

/** A note outside the scale: on the string it comes from or on the one it goes to, wherever the hand moves the least. */
function between(midi: number, from: FretLoc, to: FretLoc, w: BoxWindow): PathStep {
  const out = (f: number) => (f < 0 ? 99 : Math.max(0, w.min - f, f - w.max));
  const [a, b] = [from.string, to.string].map((string) => ({ string, fret: midi - TUNING[string] }));
  return { midi, loc: out(b.fret) < out(a.fret) ? b : a };
}

/** `ladder`: the notes of the position, rising. */
export function enclosureLine(ladder: PathStep[], w: BoxWindow): EnclosureLine {
  const down = [...ladder].reverse();
  const steps: PathStep[] = down.slice(0, 1);
  const targets: number[] = [];
  for (let i = 0; i + 2 < down.length; i++) {
    const [here, goal, under] = down.slice(i, i + 3);
    for (let m = here.midi - 1; m > goal.midi; m--) steps.push(between(m, here.loc!, goal.loc!, w));
    steps.push(under);
    for (let m = under.midi + 1; m < goal.midi; m++) steps.push(between(m, under.loc!, goal.loc!, w));
    targets.push(steps.push(goal) - 1);
  }
  // Eighth notes: an even number, so that a loop starts again on a beat — the lowest note ends the line.
  if (steps.length % 2 && down.length > 1) steps.push(down[down.length - 1]);
  return { steps, targets };
}

/** The enclosure step `i` belongs to: its first step (the note it leaves) and its target. */
export function enclosureAt({ targets }: EnclosureLine, i: number): { from: number; target: number } {
  const k = targets.findIndex((t) => t > i);
  if (k < 0) return { from: targets[targets.length - 2] ?? 0, target: targets[targets.length - 1] ?? 0 };
  return { from: k ? targets[k - 1] : 0, target: targets[k] };
}

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
/** The scale's notes as the scale writes them; the others in sharps going up, in flats going down. */
export function enclosureSpelling({ steps }: EnclosureLine, rootPc: number, formula: Formula, pref: "sharp" | "flat"): Spelled[] {
  const scale = spellFormula(rootPc, formula, pref);
  return steps.map((s, i) => {
    const pc = pcOf(s.midi);
    const own = scale.get(pc);
    if (own) return own;
    const white = NATURAL.indexOf(pc);
    if (white >= 0) return { letter: white, acc: 0 };
    const up = i + 1 < steps.length && steps[i + 1].midi > s.midi;
    return up ? { letter: NATURAL.indexOf(pc - 1), acc: 1 } : { letter: NATURAL.indexOf(pc + 1), acc: -1 };
  });
}

/** The arrows of the enclosure step `i` belongs to: from the half step above the target, round it, to the target. */
export function enclosureMoves(line: EnclosureLine, i: number): { from: FretLoc; to: FretLoc }[] {
  const { from, target } = enclosureAt(line, i);
  const at = line.steps.slice(from, target + 1);
  const first = at.findIndex((s) => s.midi === line.steps[target].midi + 1);
  return at.slice(first, -1).map((s, k) => ({ from: s.loc!, to: at[first + k + 1].loc! }));
}

/** The position, with the frets beside it that the hand stretches to kept in view. */
export function enclosureView({ steps }: EnclosureLine, w: BoxWindow): BoxWindow {
  const frets = steps.map((s) => s.loc!.fret);
  return { ...w, from: Math.min(w.min, ...frets), reach: Math.max(w.max, ...frets) };
}
