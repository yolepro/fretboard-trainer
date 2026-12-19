// Shell voicings (FS-53): the skeleton of a 7th chord — the root in the bass, the 3rd and the 7th (no 5th; the ø keeps
// its ♭5, without which it is no longer half-diminished). Two shapes per quality: root on the low E, root on the A.
// Explorer › Accords › Shell voicings shows the shapes; S'exercer › Shell voicings plays a progression with them.
import type { GuideChord } from "@/src/music/guides";
import { TUNING, pcOf } from "@/src/music/theory";

export type ShellQuality = "∆7" | "m7" | "7" | "ø" | "6" | "m6" | "°7";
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
    "6": [[5, 0], [3, 9], [2, 4]],
    m6: [[5, 0], [3, 9], [2, 3]],
    "°7": [[5, 0], [3, 9], [2, 3], [1, 6]],
  },
  5: {
    "∆7": [[4, 0], [3, 4], [2, 11]],
    m7: [[4, 0], [3, 3], [2, 10]],
    "7": [[4, 0], [3, 4], [2, 10]],
    ø: [[4, 0], [3, 6], [2, 10], [1, 3]],
    "6": [[4, 0], [3, 4], [2, 9]],
    m6: [[4, 0], [3, 3], [2, 9]],
    "°7": [[4, 0], [3, 6], [2, 9], [1, 3]],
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
    // The interval 9: the 6th (6, m6), the ♭♭7 (°7) — in the 7th's place, a guide tone.
    const label = semi === 9 ? (quality === "°7" ? "♭♭7" : "6") : LABEL[semi];
    return { string, fret, midi: TUNING[string] + fret, label, role: semi === 9 ? "seventh" : ROLE[semi] };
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

export type ShellRhythm = "charleston" | "whole" | "doubled";
export const RHYTHMS: { id: ShellRhythm; name: string; hint: string }[] = [
  {
    id: "doubled",
    name: "II–V–I sur 2 mesures",
    hint: "Rythme doublé : le II sur le 1, le V sur le 3, le I sur le 1 de la mesure suivante, puis 3 temps sans guitare (la basse et la batterie seules). Pour les progressions II–V–I.",
  },
  { id: "charleston", name: "Charleston", hint: "Deux attaques par mesure : sur le 1, puis juste avant le 3 (sur le « et » du 2). Le rythme d’accompagnement du jazz." },
  { id: "whole", name: "Une par mesure", hint: "Une attaque sur le 1, l’accord sonne toute la mesure." },
];
/** The attacks of one bar, in beats. Swung, the « and » of 2 falls on the last third of the beat. */
export const attacksOf = (r: ShellRhythm, swing = false) => (r === "charleston" ? [0, swing ? 1 + 2 / 3 : 1.5] : [0]);

// ---------------------------------------------------------------------------------------------------------------
// « II–V–I dans les 12 tonalités » (cycle des quartes: C, F, B♭… G): fixed shells, without big moves on the neck —
// two patterns that alternate (II on the low E, V on the A, I on the low E 2 frets lower; then the reverse).
// Frets from the low E to the G string (null = not played); the B and e strings are never played. Edit here.
// ---------------------------------------------------------------------------------------------------------------
type Frets4 = [number | null, number | null, number | null, number | null];
export const TWELVE_KEYS: { key: number; ii: Frets4; v: Frets4; i: Frets4 }[] = [
  { key: 0, ii: [10, null, 10, 10], v: [null, 10, 9, 10], i: [8, null, 9, 9] }, // C
  { key: 5, ii: [null, 10, 8, 10], v: [8, null, 8, 9], i: [null, 8, 7, 9] }, // F
  { key: 10, ii: [8, null, 8, 8], v: [null, 8, 7, 8], i: [6, null, 7, 7] }, // B♭
  { key: 3, ii: [null, 8, 6, 8], v: [6, null, 6, 7], i: [null, 6, 5, 7] }, // E♭
  { key: 8, ii: [6, null, 6, 6], v: [null, 6, 5, 6], i: [4, null, 5, 5] }, // A♭
  { key: 1, ii: [null, 6, 4, 6], v: [4, null, 4, 5], i: [null, 4, 3, 5] }, // D♭
  { key: 6, ii: [4, null, 4, 4], v: [null, 4, 3, 4], i: [2, null, 3, 3] }, // G♭
  { key: 11, ii: [null, 4, 2, 4], v: [2, null, 2, 3], i: [null, 2, 1, 3] }, // B (low on the neck)
  { key: 4, ii: [14, null, 14, 14], v: [null, 14, 13, 14], i: [12, null, 13, 13] }, // E (back up to fret 12)
  { key: 9, ii: [null, 14, 12, 14], v: [12, null, 12, 13], i: [null, 12, 11, 13] }, // A
  { key: 2, ii: [12, null, 12, 12], v: [null, 12, 11, 12], i: [10, null, 11, 11] }, // D
  { key: 7, ii: [null, 12, 10, 12], v: [10, null, 10, 11], i: [null, 10, 9, 11] }, // G
];
const LABELS: Record<number, [string, ShellNote["role"]]> = { 0: ["1", "root"], 3: ["♭3", "third"], 4: ["3", "third"], 6: ["♭5", "fifth"], 10: ["♭7", "seventh"], 11: ["7", "seventh"] };

function shellOfFrets(frets: Frets4, rootPc: number): Shell {
  const notes: ShellNote[] = [];
  frets.forEach((f, i) => {
    if (f === null) return;
    const string = 5 - i;
    const midi = TUNING[string] + f;
    const [label, role] = LABELS[pcOf(midi - rootPc)] ?? ["?", "root"];
    notes.push({ string, fret: f, midi, label, role });
  });
  const bass: Bass = frets[0] !== null ? 6 : 5;
  const fs = notes.map((n) => n.fret);
  const used = notes.map((n) => n.string);
  return { bass, rootFret: frets[bass === 6 ? 0 : 1]!, notes, muted: [0, 1, 2, 3, 4, 5].filter((s) => !used.includes(s)), min: Math.min(...fs), max: Math.max(...fs), ok: true };
}
const guide = (root: number, quality: ShellQuality, roman: string): GuideChord => {
  const third = quality === "∆7" || quality === "7" ? 4 : 3;
  const seventh = quality === "∆7" ? 11 : 10;
  return { root, quality, roman, third: pcOf(root + third), seventh: pcOf(root + seventh), thirdLabel: third === 4 ? "3" : "♭3", seventhLabel: seventh === 11 ? "7" : "♭7" };
};
/** The 12 II–V–I, 4 bars each (II, V, then 2 bars of I): the chords, their shells and the key of each. */
export function twelveKeys(): { chords: GuideChord[]; shells: Shell[]; keys: number[] } {
  const chords: GuideChord[] = [];
  const shells: Shell[] = [];
  const keys: number[] = [];
  TWELVE_KEYS.forEach(({ key, ii, v, i }) => {
    const steps: [GuideChord, Frets4][] = [
      [guide(pcOf(key + 2), "m7", "ii"), ii],
      [guide(pcOf(key + 7), "7", "V"), v],
      [guide(key, "∆7", "I"), i],
      [guide(key, "∆7", "I"), i],
    ];
    steps.forEach(([c, f]) => {
      chords.push(c);
      shells.push(shellOfFrets(f, c.root));
      keys.push(key);
    });
  });
  return { chords, shells, keys };
}

/**
 * The chords as played: how long each lasts and where the guitar strikes ([start, length] in beats).
 * charleston / whole: each chord `bars` bars, the attacks of every bar. doubled (II–V–I only, 3 chords): 2, 2 and 4
 * beats, one short attack each — the I then leaves 3 beats to the bass and the drums.
 */
export function rhythmPlan(n: number, rhythm: ShellRhythm, bars: number, swing: boolean): { beats: number; hits: [number, number][] }[] {
  if (rhythm === "doubled")
    return Array.from({ length: n }, (_, i) => (i % 3 === 2 ? { beats: 4, hits: [[0, 0.9]] } : { beats: 2, hits: [[0, 1.6]] }));
  const att = attacksOf(rhythm, swing);
  const hits: [number, number][] = [];
  for (let b = 0; b < bars; b++)
    att.forEach((a, j) => hits.push([b * 4 + a, ((j + 1 < att.length ? att[j + 1] : 4) - a) * 0.9]));
  return Array.from({ length: n }, () => ({ beats: bars * 4, hits }));
}
