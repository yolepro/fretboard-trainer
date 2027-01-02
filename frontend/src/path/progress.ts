/** Mon parcours: what is done, what comes next. Pure; the storage and the running step are in session.ts. */
import { PATH, type PathLevel, type PathStep } from "@/src/path/levels";

/** `level`: the one chosen (null: none yet). `done`: when, per step. `ms`: the time played so far. `notes`: « Qu’est-ce que tu as trouvé ? ». `seen`: the chords shown so far (absent before 1.180.0). */
export type PathState = { level: string | null; done: Record<string, number>; ms: Record<string, number>; notes: Record<string, string>; seen?: Record<string, number[]> };
export const NO_PATH: PathState = { level: null, done: {}, ms: {}, notes: {} };

const isObj = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
export const okPath = (p: PathState) => isObj(p) && isObj(p.done) && isObj(p.ms) && isObj(p.notes) && (p.seen === undefined || isObj(p.seen)) && (p.level === null || typeof p.level === "string");

export const levelById = (id: string | null): PathLevel | undefined => PATH.find((l) => l.id === id);
export const stepById = (id: string | null | undefined): PathStep | undefined => PATH.flatMap((l) => l.steps).find((s) => s.id === id);
export const levelOfStep = (id: string): PathLevel => PATH.find((l) => l.steps.some((s) => s.id === id))!;

/** The steps that count: those « Bientôt » do not keep a level from being finished. */
const live = (l: PathLevel) => l.steps.filter((s) => s.open);
export const countOf = (l: PathLevel, p: PathState) => ({ done: live(l).filter((s) => p.done[s.id]).length, total: live(l).length });
/** When the level was finished (its last step done), or null while a step is left. */
export function finishedAt(l: PathLevel, p: PathState): number | null {
  const at = live(l).map((s) => p.done[s.id] ?? 0);
  return at.length && at.every(Boolean) ? Math.max(...at) : null;
}
/** The next step to do in a level: after `from` first, else the first one left; none when the level is finished. */
export function nextStep(l: PathLevel, p: PathState, from?: string): PathStep | undefined {
  const steps = live(l);
  const i = steps.findIndex((s) => s.id === from);
  return [...steps.slice(i + 1), ...steps.slice(0, i + 1)].find((s) => !p.done[s.id]);
}
export const levelAfter = (l: PathLevel): PathLevel | undefined => PATH[PATH.indexOf(l) + 1];

export function withDone(p: PathState, id: string, at: number | null): PathState {
  const done = { ...p.done };
  const ms = { ...p.ms };
  if (at === null) delete done[id];
  else done[id] = at;
  const seen = { ...p.seen };
  delete ms[id]; // done, or to do again: the time and the chords seen start from 0
  delete seen[id];
  return { ...p, done, ms, seen };
}
export const seenOf = (p: PathState, id: string): number[] => p.seen?.[id] ?? [];
export const withSeen = (p: PathState, id: string, chord: number): PathState =>
  seenOf(p, id).includes(chord) ? p : { ...p, seen: { ...p.seen, [id]: [...seenOf(p, id), chord] } };
export const withTime = (p: PathState, id: string, ms: number): PathState => ({ ...p, ms: { ...p.ms, [id]: Math.round(ms) } });
export const withNote = (p: PathState, id: string, text: string): PathState => {
  const notes = { ...p.notes };
  if (text.trim()) notes[id] = text.trim();
  else delete notes[id];
  return { ...p, notes };
};
