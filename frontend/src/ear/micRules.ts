// Défis au micro (Trouve la note, Rejoue la note) : les règles d'une question, sans React (sorties de app/(tabs)/ear.tsx).
import { tr } from "@/src/i18n";
import { STRING_LABELS, octaveOf, pcOf } from "@/src/music/theory";

import { lowestPosition, positionText, type Best, type Question } from "./questions";

export type MicQuestion = Pick<Question, "targetMidi" | "pitchClassOnly" | "string" | "fret">;
export type Stable = { midi: number; count: number };
export type FrameVerdict = "correct" | "wrong" | "corrected" | "hint" | null;

/** The note heard is the one asked: the same note (any octave when the question allows it). */
export const noteMatches = (q: MicQuestion, midi: number) => (q.pitchClassOnly ? pcOf(midi) === pcOf(q.targetMidi) : midi === q.targetMidi);

/** How many frames in a row the same note has been heard. */
export const nextStable = (st: Stable, midi: number): Stable => (st.midi === midi ? { midi, count: st.count + 1 } : { midi, count: 1 });

/**
 * A note counts once it holds: 3 frames for the right one, 6 for a wrong one. After a miss (the answer is shown,
 * « correcting »), the right note goes on; another one only gets a hint.
 */
export function frameVerdict(match: boolean, count: number, correcting: boolean): FrameVerdict {
  if (match && count === 3) return correcting ? "corrected" : "correct";
  if (!match && count === 6) return correcting ? "hint" : "wrong";
  return null;
}

/** Right note name at the wrong height: said in plain words (too low / too high), no octave numbers. */
export function octaveHint(q: MicQuestion, midi: number): string | null {
  if (q.pitchClassOnly || pcOf(midi) !== pcOf(q.targetMidi) || midi === q.targetMidi) return null;
  const higher = q.targetMidi > midi;
  const far = Math.abs(q.targetMidi - midi) > 12;
  const base = higher
    ? far
      ? tr("Bonne note, mais beaucoup trop grave — joue-la bien plus aiguë")
      : tr("Bonne note, mais trop grave — joue-la plus aiguë")
    : far
      ? tr("Bonne note, mais beaucoup trop aiguë — joue-la bien plus grave")
      : tr("Bonne note, mais trop aiguë — joue-la plus grave");
  return q.string !== undefined ? `${base}, ${tr("sur la corde {s} ({l})", { s: q.string + 1, l: STRING_LABELS[q.string] })}` : base;
}

/** Second wrong note: the answer is shown (and where to play it, unless the small neck already shows it). */
export function missFeedback(q: MicQuestion, name: (pc: number) => string): string {
  const pos = q.string !== undefined && q.fret !== undefined ? { string: q.string, fret: q.fret } : lowestPosition(q.targetMidi, q.pitchClassOnly);
  const answer = `${name(pcOf(q.targetMidi))}${q.pitchClassOnly ? "" : octaveOf(q.targetMidi)}`;
  // “Manche”: the small neck under the note already shows where it is.
  const where = pos && q.string === undefined ? ` · ${positionText(pos)}` : "";
  return `${tr("Raté — c’était {answer}", { answer })}${where} · ${tr("joue-la pour continuer")}`;
}

/** A record: more notes found, or as many in less time (never with none). */
export const isBetterRun = (prev: Best | null, score: number, ms: number) => score > 0 && (!prev || score > prev.score || (score === prev.score && ms < prev.timeMs));
