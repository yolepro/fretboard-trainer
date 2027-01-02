/**
 * Improviser › a family › its progression (FS-43, FS-87): the scale to improvise with over each chord of a
 * progression, the chord's target notes, and what changes at the next chord.
 *
 * Two ways to choose the scale:
 * - par accord (chord-scale): the mode of the key when the chord belongs to it (ii dorian, V mixolydian, I ionian,
 *   IV lydian, vi aeolian…); otherwise by its quality — a dominant resolving to a minor chord a fourth up takes the
 *   « mixolydien ♭9 ♭13 » (5th mode of the harmonic minor), the others mixolydian; m7 dorian, ∆7 ionian, ø locrian.
 *   In a major II–V–I the notes stay, only the targets move; in the minor one the scale really changes (G → G♯ → G).
 * - gamme parente: one scale for the whole progression (the major key, the minor key — harmonic when a dominant is
 *   borrowed —, the blues scale for the blues). A target outside it (the 3rd of a borrowed dominant) is still shown.
 * - en mineur (1.185, after Pat Martino's minor conversion): one minor colour for several chords (`minorRoot`) — Gm over
 *   Gm7, C7, Eø and A7. Its degrees are the minor's own; the chord's real 3rd is shown apart, even outside the scale.
 */
import type { Progression } from "@/src/music/progressions";
import { guideChords, type GuideChord } from "@/src/music/guides";
import { TUNING, boxVariant, cellKey, pcOf, scaleBoxes, type BoxWindow, type DegreeKey, type Formula } from "@/src/music/theory";

/** chord: the chord-scale; parent: one scale for the progression; penta: each chord's pentatonic (modal progressions); minor: the minor to think over it. */
export type ImproScaleMode = "chord" | "parent" | "penta" | "minor";
export type ImproTargets = "arp" | "guides";
/** Anticipation: how many beats before the change the next chord shows (0: never). */
export const ANTICIPATIONS = [0, 1, 2, 4] as const;
export const IMPRO_BARS = [1, 2, 4];

type ScaleDef = { name: string; steps: number[] };
const MODES: ScaleDef[] = [
  { name: "Ionien", steps: [0, 2, 4, 5, 7, 9, 11] },
  { name: "Dorien", steps: [0, 2, 3, 5, 7, 9, 10] },
  { name: "Phrygien", steps: [0, 1, 3, 5, 7, 8, 10] },
  { name: "Lydien", steps: [0, 2, 4, 6, 7, 9, 11] },
  { name: "Mixolydien", steps: [0, 2, 4, 5, 7, 9, 10] },
  { name: "Éolien", steps: [0, 2, 3, 5, 7, 8, 10] },
  { name: "Locrien", steps: [0, 1, 3, 5, 6, 8, 10] },
];
const PHRYGIAN_DOMINANT: ScaleDef = { name: "Mixolydien ♭9 ♭13", steps: [0, 1, 4, 5, 7, 8, 10] };
// The diminished chord's scale: tone / half tone, 8 notes — the chord's 4, and one a tone above each.
const DIMINISHED: ScaleDef = { name: "Diminuée ton / demi-ton", steps: [0, 2, 3, 5, 6, 8, 9, 11] };
const BY_QUALITY: Record<string, ScaleDef> = { "7": MODES[4], m7: MODES[1], "∆7": MODES[0], ø: MODES[6], "6": MODES[0], m6: MODES[1], "°7": DIMINISHED };
const MAJOR_STEPS = MODES[0].steps;
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
const NATURAL_MINOR = MODES[5].steps;
const BLUES = [0, 3, 5, 6, 7, 10];

export type ImproScale = { name: string; root: number; pcs: number[] };
export type ImproChord = GuideChord & {
  fifth: number; // pc
  scale: ImproScale; // its chord-scale
  parent: ImproScale; // the progression's one scale
  penta: ImproScale; // its pentatonic: minor on a minor chord, major otherwise
  minor: ImproScale | null; // « En mineur »: the minor (Dorian) to think over it; null: none (°7), its chord-scale is kept
  colour?: { pc: number; label: string }; // modal progressions: the characteristic note of its mode (♯4 in Lydian)
};

/** The scale shown over a chord in a mode. */
export const scaleIn = (c: ImproChord, mode: ImproScaleMode): ImproScale => (mode === "chord" ? c.scale : mode === "penta" ? c.penta : mode === "minor" ? (c.minor ?? c.scale) : c.parent);
/** The modes a progression offers: a modal one, its mode (« Dorien ») and the pentatonics; the others, by chord, one parent scale, or « en mineur ». */
export const modesFor = (prog: Progression): ImproScaleMode[] => (prog.modal ? ["chord", "penta"] : ["chord", "parent", "minor"]);
const PENTA_MINOR = [0, 3, 5, 7, 10];
const PENTA_MAJOR = [0, 2, 4, 7, 9];

/** The characteristic degrees the modes use (`modal.color`), in semitones above the mode's tonic. */
const COLOUR_SEMIS: Record<string, number> = { "♭2": 1, "♯4": 6, "♭5": 6, "♭6": 8, "6": 9, "♭7": 10, "7": 11 };

const QUAL_STEPS: Record<string, number[]> = { "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], "∆7": [0, 4, 7, 11], ø: [0, 3, 6, 10], "6": [0, 4, 7, 9], m6: [0, 3, 7, 9], "°7": [0, 3, 6, 9] };
const flatFive = (q: string) => q === "ø" || q === "°7";
const chordPcs = (c: GuideChord) => (QUAL_STEPS[c.quality] ?? [0, 4, 7, 10]).map((s) => pcOf(c.root + s));
const isMinor = (c: GuideChord) => c.quality === "m7" || c.quality === "m" || c.quality === "m6";

/** The parent scale of a progression in a key (`keyPc`: the major tonic, as in the cadences). */
export function parentScale(prog: Progression, keyPc: number): ImproScale {
  if (prog.modal) {
    // Not offered (modesFor): the mode of the first chord.
    const m = prog.modal.scales[0];
    return { name: m.name, root: pcOf(keyPc + m.root), pcs: m.steps.map((s) => pcOf(keyPc + m.root + s)) };
  }
  if (prog.id === "blues" || prog.id === "bluesjazz") return { name: "Blues", root: keyPc, pcs: BLUES.map((s) => pcOf(keyPc + s)) };
  const major = MAJOR_STEPS.map((s) => pcOf(keyPc + s));
  if (!prog.minor) return { name: "Majeure", root: keyPc, pcs: major };
  const tonic = pcOf(keyPc + 9);
  const borrowed = guideChords(prog, keyPc).some((c) => chordPcs(c).some((p) => !major.includes(p)));
  return borrowed
    ? { name: "Mineure harmonique", root: tonic, pcs: HARMONIC_MINOR.map((s) => pcOf(tonic + s)) }
    : { name: "Mineure naturelle", root: tonic, pcs: NATURAL_MINOR.map((s) => pcOf(tonic + s)) };
}

/** The chord-scale of one chord (see the top of the file); `next`: the chord that follows (chordAfter). */
export function chordScale(c: GuideChord, next: GuideChord | null, keyPc: number): ImproScale {
  const major = MAJOR_STEPS.map((s) => pcOf(keyPc + s));
  const pcs = chordPcs(c);
  let def: ScaleDef;
  if (pcs.every((p) => major.includes(p))) def = MODES[major.indexOf(c.root)];
  else if (c.quality === "7" && next && isMinor(next) && pcOf(next.root - c.root) === 5) def = PHRYGIAN_DOMINANT;
  else def = BY_QUALITY[c.quality] ?? MODES[4];
  return { name: def.name, root: c.root, pcs: def.steps.map((s) => pcOf(c.root + s)) };
}

/** The chord that follows once chord `i` is over: the same one held two bars (A7 | A7 | Dm7) is one chord. The grid loops. */
export function chordAfter<T extends GuideChord>(chords: T[], i: number): T {
  const c = chords[i];
  for (let k = 1; k < chords.length; k++) {
    const x = chords[(i + k) % chords.length];
    if (x.root !== c.root || x.quality !== c.quality) return x;
  }
  return c;
}

/**
 * « En mineur »: the root of the minor to think over chord `i`. A minor chord: its own; ø: the minor a minor third up
 * (Eø is Gm6 over E); ∆7 and 6: the relative minor; 7: the minor of its fifth (C7: Gm), or a tone below when it goes to
 * a minor chord or comes from its iiø (A7 → Dm7: Gm too) — so a iiø–V keeps one minor. °7: none.
 */
export function minorRoot(chords: GuideChord[], i: number): number | null {
  const c = chords[i];
  if (isMinor(c)) return c.root;
  if (c.quality === "ø") return pcOf(c.root + 3);
  if (c.quality === "∆7" || c.quality === "6") return pcOf(c.root + 9);
  if (c.quality !== "7") return null;
  const next = chordAfter(chords, i);
  const prev = chords[(i - 1 + chords.length) % chords.length];
  const toMinor = isMinor(next) && pcOf(next.root - c.root) === 5;
  const fromHalfDim = prev.quality === "ø" && pcOf(c.root - prev.root) === 5;
  return pcOf(c.root + (toMinor || fromHalfDim ? 10 : 7));
}

/** « En mineur »: does the thought change with the next chord? */
export const minorChanges = (cur: ImproChord, next: ImproChord) => !cur.minor || !next.minor || cur.minor.root !== next.minor.root;

export function improChords(prog: Progression, keyPc: number): ImproChord[] {
  const chords = guideChords(prog, keyPc);
  const parent = parentScale(prog, keyPc);
  return chords.map((c, i) => {
    // A modal vamp: the mode and the pentatonic its data gives for this chord (cadences.ts).
    const of = (m: { name: string; root: number; steps: number[] }): ImproScale => ({ name: m.name, root: pcOf(keyPc + m.root), pcs: m.steps.map((s) => pcOf(keyPc + m.root + s)) });
    const scale = prog.modal ? of(prog.modal.scales[i]) : chordScale(c, chordAfter(chords, i), keyPc);
    const minor = isMinor(c) || flatFive(c.quality);
    const colour = prog.modal ? { pc: pcOf(scale.root + COLOUR_SEMIS[prog.modal.color]), label: prog.modal.color } : undefined;
    const m = prog.modal ? null : minorRoot(chords, i);
    return {
      ...c,
      colour,
      minor: m === null ? null : { name: "Mineur", root: m, pcs: MODES[1].steps.map((s) => pcOf(m + s)) },
      fifth: pcOf(c.root + (flatFive(c.quality) ? 6 : 7)),
      scale,
      parent,
      penta: prog.modal ? of(prog.modal.pentas[i]) : { name: minor ? "Penta mineure" : "Penta majeure", root: c.root, pcs: (minor ? PENTA_MINOR : PENTA_MAJOR).map((s) => pcOf(c.root + s)) },
    };
  });
}

/** The target notes of a chord, by pitch class: the arpeggio (1 3 5 7) or the guide tones (3 7). */
export function targetsOf(c: ImproChord, t: ImproTargets): Map<number, DegreeKey> {
  const m = new Map<number, DegreeKey>();
  if (t === "arp") {
    m.set(c.root, "root");
    m.set(c.fifth, "fifth");
  }
  m.set(c.third, "third");
  m.set(c.seventh, "seventh");
  return m;
}

/**
 * The targets shown in a mode: with the pentatonics, only the chord tones the pentatonic holds (over F∆7 in A minor
 * penta: A, C, E — not F); otherwise all of them (a parent scale still shows a target outside it, see the top).
 */
export function targetsIn(c: ImproChord, t: ImproTargets, mode: ImproScaleMode): Map<number, DegreeKey> {
  // « En mineur »: 1 ♭3 5 of the minor to think, whatever the targets chosen.
  if (mode === "minor" && c.minor) return new Map<number, DegreeKey>([[c.minor.root, "root"], [pcOf(c.minor.root + 3), "third"], [pcOf(c.minor.root + 7), "fifth"]]);
  const all = targetsOf(c, t);
  if (mode !== "penta") return all;
  return new Map([...all].filter(([pc]) => c.penta.pcs.includes(pc)));
}

/** A note's name over a chord: its degree for a chord tone, its tension otherwise (9, ♯11, ♭13…). */
export function degreeOver(c: ImproChord, pc: number): string {
  const i = pcOf(pc - c.root);
  if (i === 0) return "1";
  if (pc === c.third) return c.thirdLabel;
  if (pc === c.seventh) return c.seventhLabel;
  if (pc === c.fifth) return flatFive(c.quality) ? "♭5" : "5";
  const minor = c.quality === "m7" || c.quality === "m6" || flatFive(c.quality);
  const T: Record<number, string> = { 1: "♭9", 2: "9", 3: minor ? "♭3" : "♯9", 4: "3", 5: "11", 6: "♯11", 7: "5", 8: "♭13", 9: "13", 10: "♭7", 11: "7" };
  return T[i];
}

/** A major 3rd over D, A, E or B is a sharp (D7: F♯), even in a key of flats. */
export const thirdIsSharp = (c: ImproChord): boolean => pcOf(c.third - c.root) === 4 && [2, 4, 9, 11].includes(c.root);

const MINOR_DEGREES = ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"];
/** A note's name in the mode shown: « en mineur », its degree in the minor to think; otherwise over the chord. */
export const labelOver = (c: ImproChord, pc: number, mode: ImproScaleMode): string =>
  mode === "minor" && c.minor ? MINOR_DEGREES[pcOf(pc - c.minor.root)] : degreeOver(c, pc);

/**
 * The notes to avoid over a chord in its scale: a note that is not in the chord and lies a half step above a chord tone
 * (the 4th over a major chord or a dominant, the ♭6 over a minor one, the ♭2 over a half-diminished…). A dominant
 * keeps its altered tensions (♭9, ♯9, ♭13): they are its colours, not notes to avoid.
 */
export function avoidNotes(c: ImproChord, scalePcs: number[]): Set<number> {
  const tones = new Set([c.root, c.third, c.fifth, c.seventh]);
  const out = new Set<number>();
  scalePcs.forEach((pc) => {
    if (tones.has(pc) || !tones.has(pcOf(pc - 1))) return;
    if (c.quality === "7" && [1, 3, 8].includes(pcOf(pc - c.root))) return;
    out.add(pc);
  });
  return out;
}

/** True when every chord's mode has the parent scale's notes (a major II–V–I): « par accord » changes only the start and the notes to avoid. */
export const modesShareParent = (chords: ImproChord[]) =>
  chords.every((c) => c.scale.pcs.length === c.parent.pcs.length && c.scale.pcs.every((p) => c.parent.pcs.includes(p)));

export type ImproCell = {
  string: number;
  fret: number;
  midi: number;
  pc: number;
  role: DegreeKey | null; // a target of the current chord
  nextRole: DegreeKey | null; // a target of the next chord (anticipation only)
  inScale: boolean; // in the current scale (or one of its targets)
  incoming: boolean; // not in the current scale, in the next one: it is coming
  leaving: boolean; // in the current scale, not in the next one: it is going
  avoid: boolean; // a note to avoid over the current chord (« par accord » only)
  tonic: boolean; // the starting note of the scale shown (the mode's, or the parent scale's)
  chordThird: boolean; // « en mineur »: the 3rd of the real chord, shown apart (C♯ on A7, outside G minor)
  colour: boolean; // the mode's characteristic note (modal progressions), when the scale shown holds it
};

/**
 * The notes to draw in frets lo…hi: the current scale with its targets; with `next` (the anticipation), the next
 * chord's targets, the notes that come and the ones that go.
 */
/**
 * The positions of a scale, as in Les gammes (1.133): a pentatonic box (a fret window), or the exact notes of a
 * 7-note (or blues) position; each one an octave up or down too, when it fits on the neck.
 */
export function scalePositions(sc: ImproScale, fretCount: number): BoxWindow[] {
  const semis = [...new Set(sc.pcs.map((p) => pcOf(p - sc.root)))].sort((a, b) => a - b);
  const formula = { id: "impro", name: sc.name, symbol: "", group: "", intervals: semis.map((semi, i) => ({ semi, num: i + 1, label: "" })) } as Formula;
  const penta = semis.length === 5;
  const out: BoxWindow[] = [];
  const fits = (b: BoxWindow) => b.min >= 0 && b.max <= fretCount && (!b.cells || b.cells.size > 0);
  const shift = (b: BoxWindow, d: number): BoxWindow => {
    if (!b.cells) return { min: b.min + d, max: b.max + d };
    const cells = new Set([...b.cells].map((k) => { const [st, f] = k.split(":").map(Number); return cellKey(st, f + d); }));
    return { min: b.min + d, max: b.max + d, cells };
  };
  scaleBoxes(sc.root, formula, !penta).forEach((b) => {
    const own: BoxWindow = b.cells ? { min: b.min, max: b.max, cells: b.cells } : { min: b.min, max: b.max };
    // A pentatonic box an octave up: shifted here (boxVariant cuts it at the end of the neck, as if it were whole).
    // The second variant of a box. The diminished scale's (8 notes): kept only whole — cut by the end of the neck it
    // lacks notes (frets 19–22), and the whole box a fret lower is the one to play.
    const variant = b.cells ? boxVariant(b, 1) : null;
    const whole = variant && (semis.length < 8 || (variant.cells && variant.cells.size >= b.cells!.size)) ? [variant] : [];
    [own, shift(own, 12), shift(own, 24), ...whole].forEach((x) => {
      const c: BoxWindow = x.cells ? { min: x.min, max: x.max, cells: x.cells } : { min: x.min, max: x.max };
      if (fits(c) && !out.some((o) => o.min === c.min && o.max === c.max)) out.push(c);
    });
  });
  return out;
}

/**
 * The frame of each chord at a position of the key (1.133): the position of the chord's own scale nearest to the
 * key's — the hand stays there, or moves a fret or two when the scale changes (Em7 → Gm7 in E dorian: frets 2–5,
 * then the G minor pentatonic at 3–6; before, the key's frame cut it). `all`: the frames together, the neck's window.
 */
export function improFrames(chords: ImproChord[], mode: ImproScaleMode, key: { min: number; max: number }, fretCount: number): { frames: BoxWindow[]; all: { min: number; max: number } } {
  const frames = chords.map((c) => {
    const cands = scalePositions(scaleIn(c, mode), fretCount);
    let best: BoxWindow = { min: key.min, max: key.max };
    let bestScore = Infinity;
    cands.forEach((b) => {
      const overlap = Math.max(0, Math.min(b.max, key.max) - Math.max(b.min, key.min) + 1);
      const score = (Math.abs(b.min - key.min) + Math.abs(b.max - key.max)) * 10 - overlap;
      if (score < bestScore) {
        best = b;
        bestScore = score;
      }
    });
    return best;
  });
  return { frames, all: { min: Math.min(...frames.map((f) => f.min)), max: Math.max(...frames.map((f) => f.max)) } };
}

const inFrame = (b: BoxWindow, string: number, fret: number) => (b.cells ? b.cells.has(cellKey(string, fret)) : b.min <= fret && fret <= b.max);

export function improCells(
  cur: ImproChord,
  next: ImproChord | null,
  o: { mode: ImproScaleMode; targets: ImproTargets; lo: number; hi: number; wholeNeck?: boolean; curFrame?: BoxWindow; nextFrame?: BoxWindow; strings?: number[] },
): ImproCell[] {
  const scaleOf = (c: ImproChord) => new Set(scaleIn(c, o.mode).pcs);
  const curScale = scaleOf(cur);
  const curT = targetsIn(cur, o.targets, o.mode);
  const nextScale = next ? scaleOf(next) : null;
  const thirdOf = (c: ImproChord | null) => (o.mode === "minor" && c?.minor ? c.third : null);
  const third = thirdOf(cur);
  const nextThird = thirdOf(next);
  // « En mineur »: while the minor stays the same, only the next chord's 3rd is announced.
  const nextT = next ? (nextThird !== null && !minorChanges(cur, next) ? new Map<number, DegreeKey>() : new Map(targetsIn(next, o.targets, o.mode))) : null;
  if (nextT && nextThird !== null && !nextT.has(nextThird)) nextT.set(nextThird, "third");
  const avoid = o.mode === "chord" ? avoidNotes(cur, cur.scale.pcs) : new Set<number>();
  const tonicPc = scaleIn(cur, o.mode).root;
  // The mode's own note is the one to bring out: never shown as one to avoid (the ♭2 of Phrygian, the ♭6 of Aeolian).
  const colourPc = cur.colour && curScale.has(cur.colour.pc) ? cur.colour.pc : null;
  const out: ImproCell[] = [];
  for (let s = 0; s < 6; s++) {
    if (o.strings && !o.strings.includes(s)) continue; // « Cordes jouées » (FS-103): the others stay empty
    for (let f = Math.max(0, o.lo); f <= o.hi; f++) {
      const midi = TUNING[s] + f;
      const pc = pcOf(midi);
      const role = curT.get(pc) ?? null;
      const inScale = curScale.has(pc) || role !== null || pc === third;
      const inNext = !!nextScale && (nextScale.has(pc) || nextT!.has(pc));
      const incoming = !!next && !inScale && inNext;
      if (!inScale && !incoming) continue;
      // In a position: each chord's notes in its own frame (the next chord's notes, coming, in the next one's).
      // A chord's 3rd outside the minor is in no position of it: taken in the position's frets, where the hand is.
      const around = (b: BoxWindow, outside: boolean) => (outside ? b.min <= f && f <= b.max && !(s === 1 && f + 4 <= b.max) : inFrame(b, s, f));
      if (o.curFrame && inScale && !around(o.curFrame, pc === third && !curScale.has(pc))) continue;
      if (o.nextFrame && incoming && !around(o.nextFrame, pc === nextThird && !nextScale!.has(pc))) continue;
      out.push({ string: s, fret: f, midi, pc, role, nextRole: nextT?.get(pc) ?? null, inScale, incoming, leaving: !!next && inScale && role === null && pc !== third && !inNext, chordThird: pc === third, avoid: avoid.has(pc) && pc !== colourPc, tonic: inScale && pc === tonicPc, colour: pc === colourPc });
    }
  }
  // G and B are a major third apart: a note outside the major key's positions can fall twice in the frame — on G at
  // its top fret and on B at its bottom fret (E♭ over Cm7, frets 4–8). The one on B is outside the position's shape.
  // Only within one position (1.124.2): over the whole neck nearly every note of B is also on G four frets higher,
  // so the filter emptied the B string.
  if (o.wholeNeck || o.curFrame?.cells) return out; // exact positions: no note twice already
  const onG = new Set(out.filter((c) => c.string === 2).map((c) => c.midi));
  return out.filter((c) => !(c.string === 1 && onG.has(c.midi)));
}

/** The notes that change from one scale to the next (for the text under the neck). */
export function scaleChange(cur: ImproChord, next: ImproChord, mode: ImproScaleMode): { gone: number[]; come: number[] } {
  const a = scaleIn(cur, mode).pcs;
  const b = scaleIn(next, mode).pcs;
  return { gone: a.filter((p) => !b.includes(p)), come: b.filter((p) => !a.includes(p)) };
}
