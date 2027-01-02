/**
 * Mon parcours: the step being worked on. The screens only say what happens — a card opened (resume.ts), music playing
 * (keepAwake.ts), a pass played through, a game finished — and this works out when the step is done. Nothing counts while
 * another card than the step's is open.
 */
import { useSyncExternalStore } from "react";

import { levelById, seenOf, stepById, NO_PATH, okPath, withDone, withSeen, withTime, type PathState } from "@/src/path/progress";
import type { PathStep, StepTab } from "@/src/path/levels";
import { SHARED, readPref, writePref } from "@/src/prefs";

export type OpenTab = StepTab;
export const PATH_KEY = "path"; // shared: the settings of the exercises can be forgotten without losing it
export const readPath = (): PathState => {
  const p = readPref(SHARED, PATH_KEY) as PathState | undefined;
  return p && okPath(p) ? p : NO_PATH;
};
export const writePath = (p: PathState) => writePref(SHARED, PATH_KEY, p);

let step: PathStep | null = null;
let onCard = false; // the step's card is the one open
let playing = 0; // how many things play (a screen, a challenge)
let since: number | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

// The step just done: the banner shows it, until it is opened or closed.
let finished: string | null = null;
const listeners = new Set<() => void>();
const setFinished = (id: string | null) => {
  finished = id;
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
/** Called each time a step gets done by playing or by « C’est vu » (its sound). */
let onDone: ((s: PathStep) => void) | null = null;
export const whenStepDone = (fn: (s: PathStep) => void) => {
  onDone = fn;
  return () => {
    if (onDone === fn) onDone = null;
  };
};
export const useFinishedStep = () => useSyncExternalStore(subscribe, () => finished, () => null);
export const closeFinished = () => setFinished(null);

const goalMs = () => (step?.goal.kind === "minutes" ? step.goal.n * 60000 : null);

/** The clock runs while the step's card plays; its time is kept each time it stops. */
function clock() {
  const run = !!step && onCard && playing > 0 && goalMs() !== null;
  if (run === (since !== null)) return;
  if (run) {
    since = Date.now();
    timer = setTimeout(complete, Math.max(0, goalMs()! - (readPath().ms[step!.id] ?? 0)));
  } else stopClock(true);
}
function stopClock(keep: boolean) {
  if (timer) clearTimeout(timer);
  timer = null;
  if (keep && step && since !== null) writePath(withTime(readPath(), step.id, (readPath().ms[step.id] ?? 0) + Date.now() - since));
  since = null;
}
function complete() {
  if (!step) return;
  const was = step;
  const { id } = was;
  stopClock(false);
  step = null;
  writePath(withDone(readPath(), id, Date.now()));
  setFinished(id);
  onDone?.(was);
}

/** By hand: « C’est vu », « Je sais déjà faire », « à refaire ». */
export const markStep = (id: string, done: boolean) => writePath(withDone(readPath(), id, done ? Date.now() : null));

/** « Commencer »: this step is worked on. Its card opens next. */
export function startStep(id: string) {
  stopClock(true);
  step = stepById(id) ?? null;
  onCard = false;
  setFinished(null);
}
/** The playing instruction the step asks for (Improviser › Une idée). */
export const stepIdea = () => (onCard ? step?.open?.idea : undefined);

const looks = (s: PathStep) => s.goal.kind === "see" || s.goal.kind === "chords";

export function cardOpened(tab: string, id: string) {
  // No step running (the app was restarted, the card was opened from its tab): a card to look at still to do in the
  // chosen level is that step, as if « Commencer » had been touched.
  if (!step) {
    const p = readPath();
    step = levelById(p.level)?.steps.find((s) => looks(s) && s.open?.tab === tab && s.open.id === id && !p.done[s.id]) ?? null;
  }
  onCard = !!step && step.open?.tab === tab && step.open.id === id;
  listeners.forEach((fn) => fn());
  clock();
}
export function playingChanged(on: boolean) {
  playing = Math.max(0, playing + (on ? 1 : -1));
  clock();
}
/** An exercise was played through to its last note, at this tempo. */
export function passPlayed(bpm: number) {
  if (step?.goal.kind === "tempo" && onCard && bpm >= step.goal.bpm) complete();
}
/** A challenge was finished. */
export function gameFinished(id: string) {
  if (step?.goal.kind === "game" && step.open?.tab === "ear" && step.open.id === id) complete();
}

/** A card to look at (Explorer): the step to confirm, while its card is open. */
export const seeStep = () => (step && looks(step) && onCard ? step : null);
export const useSeeStep = () => useSyncExternalStore(subscribe, seeStep, () => null);
/** « C’est vu », said on the card itself. */
export function stepSeen() {
  if (seeStep()?.goal.kind === "see") complete();
}
/** A chord of the card is shown: the step is done once they all have been. */
export function chordSeen(i: number) {
  const s = seeStep();
  if (s?.goal.kind !== "chords") return;
  const was = readPath();
  const p = withSeen(was, s.id, i);
  if (p !== was) writePath(p);
  if (seenOf(p, s.id).length >= s.goal.n) complete();
}
/** The step is left as it is: nothing is asked any more. */
export function leaveStep() {
  stopClock(true);
  step = null;
  listeners.forEach((fn) => fn());
}
