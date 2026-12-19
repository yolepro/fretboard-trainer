// S’exercer › Arpèges › Les notes guides (FS-13, mockups 53 to 55): only the 3rd and the 7th of each chord of a chord
// progression. From one chord to the next, each voice stays or slides by a half step: the voice leading.
import { ALL_PROGRESSIONS, QUALITIES, type Progression } from "@/src/music/progressions";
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

export type Voice = "two" | "position" | "line"; // (« with the root » became its own exercise: Shell voicings)
export const VOICES: { id: Voice; name: string; hint: string }[] = [
  { id: "two", name: "Sur 2 cordes", hint: "Cordes de Ré et Sol : deux doigts, la main bouge de 3 cases au plus d’un accord à l’autre. Le plus compact." },
  { id: "position", name: "Dans la position", hint: "Toutes les 3ces et 7es de la position : on voit les voix sur tout le bloc." },
  { id: "line", name: "Une ligne", hint: "Une seule note par accord, la plus proche de la précédente : une vraie ligne mélodique." },
];
export type GuideShow = "degree" | "note";
export const GUIDE_BARS = [1, 2, 4];

const BLUES_12 = [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7];

/** The progressions of Explorer (with the 12 bars of the blues written out). */
export function guideProgression(c: Progression): Progression {
  if (c.id !== "blues") return c;
  return { ...c, steps: BLUES_12.map((s) => [s, "7", "7", s === 0 ? "I7" : s === 5 ? "IV7" : "V7"]) };
}
export const GUIDE_PROGS = ALL_PROGRESSIONS.map(guideProgression);
export const guideProgById = (id: string) => GUIDE_PROGS.find((c) => c.id === id) ?? GUIDE_PROGS.find((c) => c.id === "251")!;

const LABEL: Record<number, string> = { 3: "♭3", 4: "3", 10: "♭7", 11: "7" };
// The guide tone that takes the 7th's place: the 6th of a 6 / m6 chord, the ♭♭7 of a °7.
const label7 = (quality: string, iv: number) => (iv === 9 ? (quality === "°7" ? "♭♭7" : "6") : LABEL[iv]);
export function guideChords(c: Progression, keyPc: number): GuideChord[] {
  return c.steps.map(([semi, , four, roman]) => {
    const root = pcOf(keyPc + semi);
    const q = QUALITIES[four];
    return { root, quality: four, roman, third: pcOf(root + q[1]), seventh: pcOf(root + q[3]), thirdLabel: LABEL[q[1]], seventhLabel: label7(four, q[3]) };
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

/**
 * Sur 2 cordes (D and G): the 3rd and the 7th of each chord, the two fingers 3 frets apart at most. The pairs are chosen
 * for the whole progression, its return to the start included (it loops), so that the hand moves as little as
 * possible from one chord to the next (1.134: each pair used to be chosen after the previous one only — the first could
 * start on the open strings, far from the position, and the hand then jumped up to 7 frets). The first pair stays near
 * `centre` (4 frets at most: a progression that drifts, as the cycle of fifths, may start a little off to move less).
 * Moves: 3 frets at most, except the Andalusian cadence (its line goes down, then back up once a loop).
 */
export function twoStringVoicings(chords: GuideChord[], centre: number, maxFret: number): GuideNote[][] {
  if (!chords.length) return [];
  type Pair = { f1: number; f2: number; r1: "third" | "seventh"; r2: "third" | "seventh" };
  const cands: Pair[][] = chords.map((ch) => {
    const out: Pair[] = [];
    for (let f1 = 0; f1 <= maxFret; f1++)
      for (let f2 = 0; f2 <= maxFret; f2++) {
        const r1 = roleOf(ch, pcOf(TUNING[D] + f1));
        const r2 = roleOf(ch, pcOf(TUNING[G] + f2));
        if (r1 && r2 && r1 !== r2 && Math.abs(f1 - f2) <= 3) out.push({ f1, f2, r1, r2 });
      }
    return out;
  });
  if (cands.some((c) => !c.length)) return chords.map(() => []);
  // A move: the farthest finger's frets (weighted) plus both voices' semitones (on one string, a fret is a semitone).
  const move = (a: Pair, b: Pair) => Math.max(Math.abs(a.f1 - b.f1), Math.abs(a.f2 - b.f2)) * 4 + Math.abs(a.f1 - b.f1) + Math.abs(a.f2 - b.f2);
  const place = (c: Pair) => Math.abs((c.f1 + c.f2) / 2 - centre) + Math.abs(c.f1 - c.f2) * 0.2;
  let best: { cost: number; seq: Pair[] } | null = null;
  // Each first pair in turn, then the cheapest path over the chords (dynamic programming), closed by the return to it.
  for (const start of cands[0]) {
    let prev: Pair[] = [start];
    let cost = [place(start)];
    const from: number[][] = [];
    for (let i = 1; i < cands.length; i++) {
      const next: number[] = [];
      const arg: number[] = [];
      cands[i].forEach((v) => {
        let bc = Infinity;
        let bj = 0;
        prev.forEach((p, j) => {
          const c = cost[j] + move(p, v) + place(v) * 0.5;
          if (c < bc) {
            bc = c;
            bj = j;
          }
        });
        next.push(bc);
        arg.push(bj);
      });
      prev = cands[i];
      cost = next;
      from.push(arg);
    }
    let end = 0;
    let total = Infinity;
    cost.forEach((c, j) => {
      const t = c + (cands.length > 1 ? move(prev[j], start) : 0);
      if (t < total) {
        total = t;
        end = j;
      }
    });
    if (best && total >= best.cost) continue;
    const idx = [end];
    for (let i = from.length - 1; i >= 0; i--) idx.unshift(from[i][idx[0]]);
    best = { cost: total, seq: cands.length > 1 ? idx.map((j, i) => (i === 0 ? start : cands[i][j])) : [start] };
  }
  return best!.seq.map((c) => [note(D, c.f1, c.r1), note(G, c.f2, c.r2)]);
}

/**
 * Sur 2 cordes, the zones of the neck (1.134.1): the voicings of the progression that really differ, from the lowest to
 * the highest. The scale positions overlap, and on two strings neighbouring positions gave the very same voicings; the
 * arrows now move from one zone to the next. Each zone: the voicings computed around a centre (twoStringVoicings),
 * kept once, if the hand moves smoothly in it; `centre`: their mean fret, `min`/`max`: the frets they use.
 */
export type GuideZone = { voicings: GuideNote[][]; centre: number; min: number; max: number };
export function twoStringZones(chords: GuideChord[], maxFret: number): GuideZone[] {
  const seen = new Map<string, GuideZone>();
  for (let c = 0; c <= maxFret; c += 0.5) {
    const v = twoStringVoicings(chords, c, maxFret);
    const frets = v.flat().map((n) => n.fret);
    if (!frets.length) continue;
    const key = v.map((pair) => pair.map((n) => n.fret).join("/")).join(" ");
    if (!seen.has(key))
      seen.set(key, { voicings: v, centre: frets.reduce((t, f) => t + f, 0) / frets.length, min: Math.min(...frets), max: Math.max(...frets) });
  }
  // Only smooth zones: the hand moves 3 frets at most, or as little as this progression allows (the Andalusian cadence).
  const maxMove = (z: GuideZone) =>
    Math.max(...z.voicings.map((pair, i) => {
      const prev = z.voicings[(i + z.voicings.length - 1) % z.voicings.length];
      return Math.max(...pair.map((n, j) => Math.abs(n.fret - (prev[j]?.fret ?? n.fret))));
    }));
  const zones = [...seen.values()];
  const limit = Math.max(3, Math.min(...zones.map(maxMove)));
  return zones.filter((z) => maxMove(z) <= limit).sort((a, b) => a.centre - b.centre);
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
