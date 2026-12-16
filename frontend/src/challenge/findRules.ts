// Défis › Trouve sur le manche: the rules of a game, without a screen (taken out of FindChallenge in 1.135, tested).
// The screen (useFindRun) keeps the clock, the timers, the mic and the sounds; every decision is made here.
import { cellId, mistakesAllowed, type Cell, type ChallengeBest, type ChallengeOptions, type Round } from "@/src/challenge/rounds";

/** The targets of the round not found yet (lowest first). */
export const remaining = (r: Round, found: Cell[]): Cell[] => {
  const got = new Set(found.map(cellId));
  return r.targets.filter((c) => !got.has(cellId(c)));
};

/** Chord rounds are won once each degree of the chord is found (any string, any octave): count the degrees. */
const degreesFound = (cells: Cell[]) => new Set(cells.map((c) => c.label)).size;

/** Where the round stands: notes found (degrees for a chord) out of the notes to find. */
export const progressOf = (r: Round, found: Cell[]) =>
  r.need !== undefined ? { got: degreesFound(found), goal: r.need } : { got: found.length, goal: r.targets.length };

export const roundComplete = (r: Round, found: Cell[]) => {
  const { got, goal } = progressOf(r, found);
  return got >= goal;
};

export type Verdict = { kind: "found"; cell: Cell } | { kind: "already" } | { kind: "mistake"; reason: "notHere" | "order" };

/**
 * A note touched or played: `cands`, the targets at that pitch / place. Several places for one pitch (whole neck, mic):
 * the one nearest to the last note found. `inOrder` (Trouve la gamme, « dans l'ordre »): only the lowest note left.
 */
export function judge(r: Round, found: Cell[], cands: Cell[], last: Cell | null, inOrder: boolean): Verdict {
  const left = remaining(r, found);
  const open = cands.filter((c) => left.some((l) => cellId(l) === cellId(c)));
  const dist = (c: Cell) => (last ? Math.abs(c.fret - last.fret) + Math.abs(c.string - last.string) : 0);
  const hit = last ? [...open].sort((a, b) => dist(a) - dist(b))[0] : open[0];
  if (!hit) {
    if (cands.length && found.some((f) => cands.some((c) => cellId(c) === cellId(f)))) return { kind: "already" };
    return { kind: "mistake", reason: "notHere" };
  }
  const next = inOrder ? (left[0] ?? null) : null;
  if (next && cellId(next) !== cellId(hit)) return { kind: "mistake", reason: "order" };
  return { kind: "found", cell: hit };
}

/** Too many mistakes in the round: the answer is shown (3 in a position, 5 on the whole neck). */
export const tooManyMistakes = (roundErrors: number, scope: Round["scope"]) => roundErrors >= mistakesAllowed(scope);

/** The notes shown when the round is lost: those missing (for a chord, only the degrees not found yet). */
export function missingOnReveal(r: Round, found: Cell[]): Cell[] {
  const left = remaining(r, found);
  if (r.need === undefined) return left;
  const got = new Set(found.map((c) => c.label));
  return left.filter((c) => !got.has(c.label));
}

/** After round `idx`: the next one, or the end (last round; time trial: the time is up). */
export function afterRound(idx: number, o: Pick<ChallengeOptions, "rounds" | "sprintSec">, elapsedMs: number): "next" | "finish" {
  if (o.sprintSec > 0) return elapsedMs < o.sprintSec * 1000 ? "next" : "finish";
  return idx + 1 >= o.rounds ? "finish" : "next";
}

/**
 * A record? Time trial: more rounds, then fewer mistakes (at least one round). Otherwise: the fastest time, and only
 * when every round was found.
 */
export function isNewRecord(prev: ChallengeBest | null, res: { sprint: boolean; ms: number; errors: number; done: number; failed: number }): boolean {
  if (res.sprint) return res.done > 0 && (!prev || res.done > (prev.score ?? 0) || (res.done === (prev.score ?? 0) && res.errors < prev.errors));
  return res.failed === 0 && (!prev || res.ms < prev.timeMs);
}

/**
 * A pitch heard by the mic: the targets at that pitch. The detector often slips an octave on a guitar: if nothing of
 * the zone sits at this pitch but a target sits an octave away, that target. `landmark`: the shown tonic, played to find
 * one's bearings — not a mistake. `midi`: the pitch kept (after the octave correction).
 */
export function micTargets(r: Round, heard: number): { midi: number; cands: Cell[]; landmark: boolean } {
  let midi = heard;
  const zoneHas = (m: number) => r.targets.some((c) => c.midi === m) || r.tonics.some((c) => c.midi === m);
  if (!zoneHas(midi)) {
    const near = [midi - 12, midi + 12].find((m) => r.targets.some((c) => c.midi === m));
    if (near !== undefined) midi = near;
  }
  const cands = r.targets.filter((c) => c.midi === midi);
  return { midi, cands, landmark: !cands.length && r.tonics.some((c) => c.midi === midi) };
}
