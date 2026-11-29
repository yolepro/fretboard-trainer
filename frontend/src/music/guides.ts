// S’exercer › Arpèges › Les notes guides (FS-13, mockups 53 to 55): only the 3rd and the 7th of each chord of a chord
// progression. From one chord to the next, each voice stays or slides by a half step: the voice leading.
import { ALL_CADENCES, QUALITIES, type Cadence } from "@/src/music/cadences";
import { TUNING, cellKey, pcOf } from "@/src/music/theory";

export type GuideChord = {
  root: number; // pc
  quality: string; // 4-note quality: ∆7, m7, 7, ø
  roman: string;
  third: number; // pc
  seventh: number; // pc
  thirdLabel: string; // 3, ♭3
  seventhLabel: string; // 7, ♭7
};
export type GuideNote = { string: number; fret: number; midi: number; role: "third" | "seventh" | "root" };

export type Voice = "two" | "position" | "line" | "shell";
export const VOICES: { id: Voice; name: string; hint: string }[] = [
  { id: "two", name: "Sur 2 cordes", hint: "Cordes de Ré et Sol : deux doigts, une case de déplacement au plus. Le plus compact." },
  { id: "position", name: "Dans la position", hint: "Toutes les 3ces et 7es de la position : on voit les voix sur tout le bloc." },
  { id: "line", name: "Une ligne", hint: "Une seule note par accord, la plus proche de la précédente : une vraie ligne mélodique." },
  { id: "shell", name: "Avec la fondamentale", hint: "Fondamentale + 3ce + 7e (accord « shell ») : pour accompagner avec." },
];
export type GuideShow = "degree" | "note";
export const GUIDE_BARS = [1, 2, 4];

const BLUES_12 = [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7];

/** The progressions of Explorer (with the 12 bars of the blues written out). */
export function guideProgression(c: Cadence): Cadence {
  if (c.id !== "blues") return c;
  return { ...c, steps: BLUES_12.map((s) => [s, "7", "7", s === 0 ? "I7" : s === 5 ? "IV7" : "V7"]) };
}
export const GUIDE_PROGS = ALL_CADENCES.map(guideProgression);
export const guideProgById = (id: string) => GUIDE_PROGS.find((c) => c.id === id) ?? GUIDE_PROGS.find((c) => c.id === "251")!;

const LABEL: Record<number, string> = { 3: "♭3", 4: "3", 10: "♭7", 11: "7" };
export function guideChords(c: Cadence, keyPc: number): GuideChord[] {
  return c.steps.map(([semi, , four, roman]) => {
    const root = pcOf(keyPc + semi);
    const q = QUALITIES[four];
    return { root, quality: four, roman, third: pcOf(root + q[1]), seventh: pcOf(root + q[3]), thirdLabel: LABEL[q[1]], seventhLabel: LABEL[q[3]] };
  });
}

const roleOf = (ch: GuideChord, pc: number): "third" | "seventh" | null => (pc === ch.third ? "third" : pc === ch.seventh ? "seventh" : null);
const note = (string: number, fret: number, role: GuideNote["role"]): GuideNote => ({ string, fret, midi: TUNING[string] + fret, role });

/** Dans la position: every 3rd and 7th within frets [min, max]. */
export function positionNotes(ch: GuideChord, min: number, max: number): GuideNote[] {
  const out: GuideNote[] = [];
  TUNING.forEach((open, s) => {
    for (let f = Math.max(0, min); f <= max; f++) {
      const r = roleOf(ch, pcOf(open + f));
      if (r) out.push(note(s, f, r));
    }
  });
  return out;
}

const D = 3; // string indexes (0 = high e): D
const G = 2; // G

/** Sur 2 cordes (D and G): the 3rd and the 7th of each chord, as close as possible to the previous pair. */
export function twoStringVoicings(chords: GuideChord[], centre: number, maxFret: number): GuideNote[][] {
  let prev: GuideNote[] | null = null;
  return chords.map((ch) => {
    let best: GuideNote[] = [];
    let bestCost = Infinity;
    for (let f1 = 0; f1 <= maxFret; f1++) {
      for (let f2 = 0; f2 <= maxFret; f2++) {
        const r1 = roleOf(ch, pcOf(TUNING[D] + f1));
        const r2 = roleOf(ch, pcOf(TUNING[G] + f2));
        if (!r1 || !r2 || r1 === r2) continue;
        const lo = TUNING[D] + f1;
        const hi = TUNING[G] + f2;
        const cost = prev
          ? Math.abs(lo - prev[0].midi) + Math.abs(hi - prev[1].midi) + Math.abs(f1 - f2) * 0.1
          : Math.abs(f1 - f2) * 2 + Math.abs((f1 + f2) / 2 - centre);
        if (cost < bestCost) {
          bestCost = cost;
          best = [note(D, f1, r1), note(G, f2, r2)];
        }
      }
    }
    prev = best;
    return best;
  });
}

/** Avec la fondamentale: the pair on D-G plus the root on the A or low E string, the one closest to the pair. */
export function shellVoicings(chords: GuideChord[], centre: number, maxFret: number): GuideNote[][] {
  return twoStringVoicings(chords, centre, maxFret).map((pair, i) => {
    const mid = (pair[0].fret + pair[1].fret) / 2;
    let best: GuideNote | null = null;
    [5, 4].forEach((s) => {
      for (let f = 0; f <= maxFret; f++) {
        if (pcOf(TUNING[s] + f) !== chords[i].root) continue;
        if (!best || Math.abs(f - mid) < Math.abs(best.fret - mid)) best = note(s, f, "root");
      }
    });
    return best ? [best, ...pair] : pair;
  });
}

/** Une ligne: one guide tone per chord in frets [min, max], the closest to the previous one (starts on the 3rd). */
export function lineNotes(chords: GuideChord[], min: number, max: number): GuideNote[][] {
  let prev: GuideNote | null = null;
  const centre = (min + max) / 2;
  return chords.map((ch) => {
    let best: GuideNote | null = null;
    let bestCost = Infinity;
    TUNING.forEach((open, s) => {
      for (let f = Math.max(0, min); f <= max; f++) {
        const r = roleOf(ch, pcOf(open + f));
        if (!r) continue;
        const midi = open + f;
        const cost = prev
          ? Math.abs(midi - prev.midi) * 10 + Math.abs(s - prev.string)
          : (r === "third" ? 0 : 100) + Math.abs(f - centre) + s * 3; // the 3rd, on a high string, mid-position
        if (cost < bestCost) {
          bestCost = cost;
          best = note(s, f, r);
        }
      }
    });
    prev = best;
    return best ? [best] : [];
  });
}

/** What each guide tone of the previous chord becomes: it stays, or moves to the closest guide tone of this one. */
export type Move = { from: number; fromRole: "third" | "seventh"; to: number; toRole: "third" | "seventh"; semis: number };
export function movesOf(prev: GuideChord, cur: GuideChord): Move[] {
  return ([prev.third, prev.seventh] as const).map((pc, k) => {
    const fromRole = k === 0 ? "third" : "seventh";
    const cands = [cur.third, cur.seventh].map((q) => ({ q, d: ((q - pc + 18) % 12) - 6 }));
    cands.sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
    const { q, d } = cands[0];
    return { from: pc, fromRole, to: q, toRole: q === cur.third ? "third" : "seventh", semis: d };
  });
}
/** « = », « ↓½ » (a half step down), « ↑1 » (a whole step up), « ↓1½ »… */
export function moveTag(semis: number): string {
  if (semis === 0) return "=";
  const n = Math.abs(semis);
  const tones = `${Math.floor(n / 2) || ""}${n % 2 ? "½" : ""}`;
  return `${semis < 0 ? "↓" : "↑"}${tones}`;
}

export const cellsOf = (notes: GuideNote[]) => new Set(notes.map((n) => cellKey(n.string, n.fret)));
