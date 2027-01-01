/**
 * S'exercer › Majeure et Bertha (FS-118): from the major scale to the diminished scale — « mode de Bertha » for French
 * jazz players — and back, in one position and without a leap. Eight notes of the one, eight of the other; the line
 * goes on to the next note of the scale of the moment, and turns at the ends of the position.
 */
import { positionLadder } from "./exercises";
import { spellFormula, type Spelled } from "./score";
import { SCALES, TUNING, cellKey, pcOf, type BoxWindow, type Formula, type FretLoc, type PathStep } from "./theory";

/** Where Bertha is played: on the dominant (half / whole, V7 → I) or on the tonic (whole / half, I°7 → I). */
export type BerthaForm = "dominant" | "tonic";
export const BERTHA_FORMS: { id: BerthaForm; step: number; scaleId: string; symbol: string }[] = [
  { id: "dominant", step: 7, scaleId: "halfwhole", symbol: "7" },
  { id: "tonic", step: 0, scaleId: "wholehalf", symbol: "°7" },
];
const formOf = (id: BerthaForm) => BERTHA_FORMS.find((f) => f.id === id)!;
const MAJOR = SCALES.find((s) => s.id === "major")!;
export const berthaRoot = (keyPc: number, form: BerthaForm) => pcOf(keyPc + formOf(form).step);
export const berthaFormula = (form: BerthaForm): Formula => SCALES.find((s) => s.id === formOf(form).scaleId)!;

const bits = (n: number) => n.toString(2).replace(/0/g, "").length;
const EACH = 8; // notes of a scale before the other takes over
/** Whether note `i` belongs to Bertha. */
export const berthaAt = (i: number) => Math.floor(i / EACH) % 2 === 1;

/** The scale about to come is shown this many notes before it is played. */
export const AHEAD = 4;
/** Whether the other scale comes within the next notes (`length`: of the line; looping, the first bar follows the last). */
export function berthaSoon(i: number, length: number, loop: boolean): boolean {
  const to = i + AHEAD < length ? i + AHEAD : loop ? (i + AHEAD) % length : i;
  return berthaAt(to) !== berthaAt(i);
}

/** `major`, `bertha`: the notes of each scale in this position, for the neck. */
export type BerthaLine = { steps: PathStep[]; major: PathStep[]; bertha: PathStep[] };

export function berthaLine(keyPc: number, form: BerthaForm, w: BoxWindow, loop: boolean): BerthaLine {
  const major = positionLadder(keyPc, MAJOR, w);
  if (major.length < EACH) return { steps: [], major, bertha: [] };
  const [low, high] = [major[0].midi, major[major.length - 1].midi];
  const own = new Map(major.map((s) => [s.midi, s.loc!]));
  const root = berthaRoot(keyPc, form);
  const tones = new Set(berthaFormula(form).intervals.map((i) => pcOf(root + i.semi)));
  const bertha: PathStep[] = [];
  for (let m = low; m <= high; m++) if (tones.has(pcOf(m))) bertha.push({ midi: m, loc: own.get(m) ?? place(m, w, own) });

  const scales = [major, bertha];
  /** The walk from a note, `n` notes long. `flips`: one bit a bar, for those that turn back as they start. */
  const walk = (from: number, n: number, flips = 0) => {
    const steps: PathStep[] = [major.find((s) => s.midi === from)!];
    let midi = from;
    let rising = true;
    const next = (i: number) => {
      if (i % EACH === 0 && (flips >> (i / EACH)) & 1) rising = !rising;
      const notes = scales[berthaAt(i) ? 1 : 0];
      const go = () => (rising ? notes.find((s) => s.midi > midi) : notes.filter((s) => s.midi < midi).pop());
      let s = go();
      if (!s) {
        rising = !rising;
        s = go()!;
      }
      midi = s.midi;
      return s;
    };
    while (steps.length < n) steps.push(next(steps.length));
    return steps;
  };

  // It starts on the tonic, rising. Looping, the last note of Bertha leads back to that tonic by a step, after two or
  // three rounds: on its own if it can, else by turning back at a bar line — as few times as possible.
  const tonic = major.find((s) => pcOf(s.midi) === keyPc)!.midi;
  if (loop)
    for (let turned = 0; turned <= 5; turned++)
      for (const rounds of [2, 3])
        for (let flips = 0; flips < 1 << (rounds * 2); flips += 2) {
          if (bits(flips) !== turned) continue;
          const steps = walk(tonic, rounds * 2 * EACH, flips);
          const home = Math.abs(steps[steps.length - 1].midi - tonic);
          if (home === 1 || home === 2) return { steps, major, bertha };
        }
  // Once: there and back twice, then home to a note of the tonic chord, on a beat.
  const steps = walk(tonic, 5 * EACH + 16);
  let end = 4 * EACH;
  const settled = (i: number) => [0, 4, 7].includes(pcOf(steps[i].midi - keyPc));
  while (end < 5 * EACH - 1 && !settled(end)) end++;
  return { steps: steps.slice(0, end + 1), major, bertha };
}

/** A note outside the major position: on the string where the hand moves the least. */
function place(midi: number, w: BoxWindow, own: Map<number, FretLoc>): FretLoc {
  const taken = new Set([...own.values()].map((l) => cellKey(l.string, l.fret)));
  const out = (f: number) => (f < 0 ? 99 : Math.max(0, w.min - f, f - w.max));
  return TUNING.map((open, string) => ({ string, fret: midi - open }))
    .filter((l) => !taken.has(cellKey(l.string, l.fret)))
    .reduce((a, b) => (out(b.fret) <= out(a.fret) ? b : a));
}

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
/** The key's own names first; the others as Bertha writes them on its root, unless that takes a double accidental. */
export function berthaSpelling({ steps }: { steps: PathStep[] }, keyPc: number, form: BerthaForm, pref: "sharp" | "flat"): Spelled[] {
  const key = spellFormula(keyPc, MAJOR, pref);
  const flats = [...key.values()].some((s) => s.acc < 0);
  const scale = spellFormula(berthaRoot(keyPc, form), berthaFormula(form), flats ? "flat" : pref);
  return steps.map((s) => {
    const pc = pcOf(s.midi);
    const named = key.get(pc) ?? scale.get(pc);
    if (named && Math.abs(named.acc) < 2) return named;
    const white = NATURAL.indexOf(pc);
    if (white >= 0) return { letter: white, acc: 0 };
    return flats ? { letter: NATURAL.indexOf(pcOf(pc + 1)), acc: -1 } : { letter: NATURAL.indexOf(pcOf(pc - 1)), acc: 1 };
  });
}
