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
type Note = { midi: number; string: number; fret: number };
/** The notes of a position's ladder that have a place on the neck. */
export const placedNotes = (ladder: PathStep[]): Note[] => ladder.flatMap((s) => (s.loc ? [{ midi: s.midi, string: s.loc.string, fret: s.loc.fret }] : []));

/**
 * The name of a finger of the left hand: its number, 1 = index … 4 = pinky, 0 = open string (letters — p i m a — are
 * the right hand's).
 */
export const fingerLabel = (f: Finger): string => String(f);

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

/** Alternate picking where some notes are reached by a slide: no stroke on them, the next note goes on alternating. */
export function pickSlides(count: number, slides: number[]): ("down" | "up" | null)[] {
  let n = 0;
  return Array.from({ length: count }, (_, i) => (slides.includes(i) ? null : n++ % 2 === 0 ? "down" : "up"));
}

export type PickMode = "alternate" | "sweep" | "economy";
type Picked = { midi: number; loc?: { string: number } | null };
/**
 * The pick strokes of a sequence (the arpeggios offer the three ways):
 * - alternate: down, up, down… strictly, note after note;
 * - sweep: the pick follows the line — down while it goes up, up while it comes down, even on one string;
 * - economy: alternate on one string; on a change of string, the stroke that goes towards the new string (down
 *   towards a higher string, up towards a lower one).
 */
export function pickSequence(steps: Picked[], mode: PickMode): ("down" | "up")[] {
  if (mode === "alternate") return pickStrokes(steps.length);
  const out: ("down" | "up")[] = [];
  const dirOf = (i: number): "down" | "up" => {
    const j = i > 0 ? i - 1 : 1;
    if (j >= steps.length) return "down";
    const up = i > 0 ? steps[i].midi >= steps[j].midi : steps[j].midi >= steps[i].midi;
    return up ? "down" : "up";
  };
  steps.forEach((st, i) => {
    if (i === 0) return out.push(dirOf(0));
    const prev = steps[i - 1];
    const sameString = st.loc && prev.loc && st.loc.string === prev.loc.string;
    if (mode === "sweep") {
      const d = dirOf(i);
      // A turn on the same string (the top of the arpeggio): the next stroke goes the other way.
      out.push(sameString && d === out[i - 1] && st.midi === prev.midi ? (d === "down" ? "up" : "down") : d);
    } else if (sameString || !st.loc || !prev.loc) out.push(out[i - 1] === "down" ? "up" : "down");
    else out.push(st.loc.string < prev.loc.string ? "down" : "up"); // string 0 = high E: a lower index is a higher string
  });
  return out;
}

/** The legend of the fingers (FS-85). */
export const FINGER_LEGEND = "1 index · 2 majeur · 3 annulaire · 4 auriculaire · 0 à vide";
