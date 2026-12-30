/**
 * Explorer › Les arpèges (FS-82): a position made whole. The raw box of a chord can miss a chord tone that sits one fret
 * outside; and when an E string holds a single note, the arpeggio stops short: it starts lower and ends higher.
 */
import { windowNotes } from "./exercises";
import { TUNING, cellKey, pcOf, type BoxWindow, type Formula, type PathStep } from "./theory";

const REACH = 5; // frets between two notes of an E string

export function arpeggioPosition(rootPc: number, formula: Formula, window: BoxWindow, fretCount: number): BoxWindow {
  const pcs = new Set(formula.intervals.map((i) => pcOf(rootPc + i.semi)));
  const has = (string: number, fret: number) => fret >= 0 && fret <= fretCount && pcs.has(pcOf(TUNING[string] + fret));
  const cells = new Set<string>();
  TUNING.forEach((_, s) => {
    for (let f = Math.max(0, window.min); f <= Math.min(fretCount, window.max); f++) if (has(s, f) && (!window.cells || window.cells.has(cellKey(s, f)))) cells.add(cellKey(s, f));
  });
  const box = { min: window.min, max: window.max, cells };
  const notes = windowNotes(rootPc, formula, box);
  if (!notes.length) return window;

  // The chord tones missing on the way up: each at the place closest to the hand (the lower fret when two are as close).
  const heard = new Set(notes.map((n) => n.midi));
  for (let midi = notes[0].midi + 1; midi < notes[notes.length - 1].midi; midi++) {
    if (!pcs.has(pcOf(midi)) || heard.has(midi)) continue;
    const away = (f: number) => Math.max(window.min - f, f - window.max, 0);
    const best = TUNING.map((open, s) => ({ s, f: midi - open })).filter(({ s, f }) => has(s, f)).sort((a, b) => away(a.f) - away(b.f) || a.f - b.f)[0];
    if (best) cells.add(cellKey(best.s, best.f));
  }

  // Four notes and more: two notes on each E string, the added one lower on the low E, higher on the high e.
  if (pcs.size >= 4)
    for (const [string, dir] of [[5, -1], [0, 1]]) {
      const frets = notes.filter((n) => n.loc!.string === string).map((n) => n.loc!.fret);
      if (frets.length !== 1) continue;
      for (let d = 1; d <= REACH; d++)
        if (has(string, frets[0] + dir * d)) {
          cells.add(cellKey(string, frets[0] + dir * d));
          break;
        }
    }
  const frets = [...cells].map((k) => Number(k.split(":")[1]));
  return { min: Math.min(...frets), max: Math.max(...frets), cells };
}

/** Up, then down by the same notes; in a loop, the first note is not played twice. */
export function upAndDown(up: PathStep[], repeat: boolean): PathStep[] {
  if (up.length < 2) return up;
  const both = [...up, ...[...up].reverse().slice(1)];
  return repeat ? both.slice(0, -1) : both;
}
