/**
 * Left-hand fingers and pick strokes of a scale played in a position (FS-85).
 *
 * Fingers: one finger per fret — the index on the position's base fret, the pinky three frets up. A note one fret
 * under the base is the index stretching back, one fret over the pinky's fret the pinky stretching. The base is the
 * fret that leaves the fewest notes outside the four frets; on a tie, the one where the stretches are the index's
 * (it prepares the next string). When a string ends with index then ring a whole step up and the next string starts
 * with the index stretching back, that note is played with the pinky rather than the ring finger: the hand is then
 * open for the stretch (in a major scale, the 5th and 6th degrees).
 *
 * Pick: strict alternate picking along the notes — down, up, down… An even number of notes per loop comes back to a
 * down stroke on the first note.
 */
import { cellKey, type PathStep } from "@/src/music/theory";

export type Finger = 0 | 1 | 2 | 3 | 4; // 0: open string
export type FingerStyle = "none" | "initials" | "numbers";
type Note = { midi: number; string: number; fret: number };
/** The notes of a position's ladder that have a place on the neck. */
export const placedNotes = (ladder: PathStep[]): Note[] => ladder.flatMap((s) => (s.loc ? [{ midi: s.midi, string: s.loc.string, fret: s.loc.fret }] : []));

/** The name of a finger: initials (Index, Majeur, Annulaire, Auriculaire) or numbers (1 = index … 4 = pinky). */
export function fingerLabel(f: Finger, style: Exclude<FingerStyle, "none">): string {
  if (f === 0) return "0";
  return style === "numbers" ? String(f) : (["", "I", "M", "A", "Au"] as const)[f];
}

/** The fingers of a position's notes (its ladder), by cellKey. */
export function scaleFingering(notes: Note[]): Map<string, Finger> {
  const out = new Map<string, Finger>();
  const fretted = notes.filter((n) => n.fret > 0);
  notes.filter((n) => n.fret === 0).forEach((n) => out.set(cellKey(n.string, 0), 0));
  if (!fretted.length) return out;
  const frets = fretted.map((n) => n.fret);
  const lo = Math.min(...frets);
  const hi = Math.max(...frets);
  // The base fret (index): fewest notes outside base … base + 3; on a tie the higher base (index stretches).
  let base = lo;
  let best = Infinity;
  for (let b = lo - 1; b <= Math.max(lo, hi - 3) + 1; b++) {
    if (b < 1) continue;
    const cost = fretted.reduce((t, n) => t + (n.fret < b || n.fret > b + 3 ? 1 : 0) + (n.fret < b - 1 || n.fret > b + 4 ? 10 : 0), 0);
    if (cost < best || (cost === best && b > base)) {
      best = cost;
      base = b;
    }
  }
  const raw = (fret: number): Finger => {
    const d = fret - base;
    return (d < 0 ? 1 : d > 3 ? 4 : d + 1) as Finger;
  };
  for (let s = 0; s < 6; s++) {
    const onString = fretted.filter((n) => n.string === s).sort((a, b) => a.fret - b.fret);
    const fingers: Finger[] = [];
    onString.forEach((n, i) => {
      let f = raw(n.fret);
      // Two notes on one string never share a finger: the higher one takes the next finger up.
      if (i > 0 && f <= fingers[i - 1]) f = Math.min(4, fingers[i - 1] + 1) as Finger;
      fingers.push(f);
    });
    // A pinky stretch above a pinky note: the notes under it move down a finger (3 · 5 · 6 → M · A · Au).
    for (let i = fingers.length - 2; i >= 0; i--) if (fingers[i] >= fingers[i + 1]) fingers[i] = Math.max(1, fingers[i + 1] - 1) as Finger;
    // Index then ring a whole step up as the string's last notes, and the next string starts with the index stretching
    // back: the ring note is played with the pinky — the hand opens towards the stretch (in a major scale: the 5th and
    // 6th degrees).
    const k = onString.length - 1;
    const next = fretted.filter((n) => n.string === s - 1);
    const nextStretches = next.length > 0 && Math.min(...next.map((n) => n.fret)) < base;
    if (k >= 1 && nextStretches && fingers[k - 1] === 1 && fingers[k] === 3 && onString[k].fret - onString[k - 1].fret === 2) fingers[k] = 4;
    onString.forEach((n, i) => out.set(cellKey(n.string, n.fret), fingers[i]));
  }
  return out;
}

/** Alternate picking along the notes: "down" on the first. */
export const pickStrokes = (count: number): ("down" | "up")[] => Array.from({ length: count }, (_, i) => (i % 2 === 0 ? "down" : "up"));

/** The legend of the fingers and the pick strokes (FS-85). */
export function fingerLegend(names: "initials" | "numbers"): string {
  return names === "numbers" ? "1 index · 2 majeur · 3 annulaire · 4 auriculaire · 0 à vide" : "I index · M majeur · A annulaire · Au auriculaire · 0 à vide";
}
