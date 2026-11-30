// Shell voicings (FS-53): the skeleton of a 7th chord — the root in the bass, the 3rd and the 7th (no 5th; the ø keeps
// its ♭5, without which it is no longer half-diminished). Two shapes per quality: root on the low E, root on the A.
// Explorer › Accords › Shell voicings shows the shapes; S'exercer › Shell voicings plays a progression with them.
import type { GuideChord } from "@/src/music/guides";
import { TUNING, pcOf } from "@/src/music/theory";

export type ShellQuality = "∆7" | "m7" | "7" | "ø";
export const SHELL_QUALITIES: { id: ShellQuality; name: string }[] = [
  { id: "∆7", name: "Majeur 7" },
  { id: "m7", name: "Mineur 7" },
  { id: "7", name: "7 (dominante)" },
  { id: "ø", name: "Demi-diminué" },
];
export type Bass = 6 | 5; // the string of the root
export const BASSES: { id: Bass; name: string; order: string }[] = [
  { id: 6, name: "Basse sur Mi", order: "1 – 7 – 3" },
  { id: 5, name: "Basse sur La", order: "1 – 3 – 7" },
];

/** Semitones above the root, string by string (Fretboard strings, 0 = high e). */
const TEMPLATES: Record<Bass, Record<ShellQuality, [number, number][]>> = {
  6: {
    "∆7": [[5, 0], [3, 11], [2, 4]],
    m7: [[5, 0], [3, 10], [2, 3]],
    "7": [[5, 0], [3, 10], [2, 4]],
    ø: [[5, 0], [3, 10], [2, 3], [1, 6]],
  },
  5: {
    "∆7": [[4, 0], [3, 4], [2, 11]],
    m7: [[4, 0], [3, 3], [2, 10]],
    "7": [[4, 0], [3, 4], [2, 10]],
    ø: [[4, 0], [3, 6], [2, 10], [1, 3]],
  },
};
const LABEL: Record<number, string> = { 0: "1", 3: "♭3", 4: "3", 6: "♭5", 10: "♭7", 11: "7" };
const ROLE: Record<number, "root" | "third" | "fifth" | "seventh"> = { 0: "root", 3: "third", 4: "third", 6: "fifth", 10: "seventh", 11: "seventh" };

export type ShellNote = { string: number; fret: number; midi: number; label: string; role: "root" | "third" | "fifth" | "seventh" };
export type Shell = { bass: Bass; rootFret: number; notes: ShellNote[]; muted: number[]; min: number; max: number; ok: boolean }; // ok: every note found on the neck

/** The root's fret on the bass string, from 1 (the shape is movable: no open string). */
export const rootFretOf = (rootPc: number, bass: Bass, from = 1) => {
  const f0 = pcOf(rootPc - TUNING[bass === 6 ? 5 : 4]);
  let f = f0;
  while (f < from) f += 12;
  return f;
};

/** The shell of a chord, its root at `rootFret` on the bass string; each other note the closest to it. */
export function shellAt(quality: ShellQuality, bass: Bass, rootFret: number, rootPc: number): Shell {
  let ok = true;
  const notes: ShellNote[] = TEMPLATES[bass][quality].map(([string, semi]) => {
    const pc = pcOf(rootPc + semi);
    let fret = -1;
    for (let d = 0; d <= 6; d++) {
      if (pcOf(TUNING[string] + rootFret - d) === pc && rootFret - d >= 0) {
        fret = rootFret - d;
        break;
      }
      if (pcOf(TUNING[string] + rootFret + d) === pc) {
        fret = rootFret + d;
        break;
      }
    }
    if (fret < 0) {
      ok = false; // below the nut (B♭m7 with its root at fret 1 on the A): this shape is played an octave higher
      fret = rootFret;
    }
    return { string, fret, midi: TUNING[string] + fret, label: LABEL[semi], role: ROLE[semi] };
  });
  const used = notes.map((n) => n.string);
  const frets = notes.map((n) => n.fret);
  return { bass, rootFret, notes, muted: [0, 1, 2, 3, 4, 5].filter((s) => !used.includes(s)), min: Math.min(...frets), max: Math.max(...frets), ok };
}

/** The lowest playable shell of a chord on a bass string. */
export function firstShell(quality: ShellQuality, bass: Bass, rootPc: number): Shell {
  const s = shellAt(quality, bass, rootFretOf(rootPc, bass), rootPc);
  return s.ok ? s : shellAt(quality, bass, s.rootFret + 12, rootPc);
}

/**
 * The shells of a progression: the bass goes from the low E to the A and back so that the hand stays in one area;
 * each chord is chosen with its neighbours (dynamic programming), the first on the asked bass string.
 */
export function progressionShells(chords: GuideChord[], startBass: Bass, maxFret = 15): Shell[] {
  const options = chords.map((ch, i) => {
    const out: Shell[] = [];
    ([6, 5] as Bass[]).forEach((b) => {
      if (i === 0 && b !== startBass) return;
      for (let f = rootFretOf(ch.root, b); f <= maxFret + 12; f += 12) {
        const s = shellAt(ch.quality as ShellQuality, b, f, ch.root);
        if (s.ok && (s.max <= maxFret || !out.length)) out.push(s);
      }
    });
    return out;
  });
  const pitch = (s: Shell) => s.notes.map((n) => n.midi).sort((a, b) => a - b);
  // The first chord: low on the neck (frets 1–8 rather than its octave).
  let cost = options[0].map((s) => Math.max(0, s.min - 8) * 2);
  const from: number[][] = [];
  for (let i = 1; i < options.length; i++) {
    const next: number[] = [];
    const arg: number[] = [];
    options[i].forEach((s) => {
      let best = Infinity;
      let bj = 0;
      options[i - 1].forEach((p, j) => {
        const a = pitch(p);
        const b = pitch(s);
        const move = b.slice(1).reduce((t, x, k) => t + Math.abs(x - a[Math.min(k + 1, a.length - 1)]), 0); // the upper voices
        const c = cost[j] + move + Math.abs(s.rootFret - p.rootFret) * 1.5;
        if (c < best) {
          best = c;
          bj = j;
        }
      });
      next.push(best);
      arg.push(bj);
    });
    cost = next;
    from.push(arg);
  }
  let end = 0;
  cost.forEach((c, j) => c < cost[end] && (end = j));
  const idx = [end];
  for (let i = from.length - 1; i >= 0; i--) idx.unshift(from[i][idx[0]]);
  return idx.map((j, i) => options[i][j]);
}

export type ShellRhythm = "charleston" | "whole";
export const RHYTHMS: { id: ShellRhythm; name: string; hint: string }[] = [
  { id: "charleston", name: "Charleston", hint: "Deux attaques par mesure : sur le 1, puis juste avant le 3 (sur le « et » du 2). Le rythme d’accompagnement du jazz." },
  { id: "whole", name: "Une par mesure", hint: "Une attaque sur le 1, l’accord sonne toute la mesure." },
];
/** The attacks of one bar, in beats. */
export const attacksOf = (r: ShellRhythm) => (r === "charleston" ? [0, 1.5] : [0]);
