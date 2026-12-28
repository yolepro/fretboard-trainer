/**
 * FS-97 — a grid that loops with no gap. The sound of one pass loops by itself (pad.ts); what is played note by note
 * (the guitar on the web, or before its samples are decoded) is scheduled one pass ahead; a start in the middle of
 * the grid is an intro, heard once (like the count-in), then the whole grid loops. Before, each pass was mixed again
 * and started over at the end of the one before: a pause at every repeat. Pure: loop.test.ts.
 */

/** pass: the pass of the loop being heard (0 the first after the intro); last: where in it; scheduled: the last pass whose notes are scheduled. */
export type LoopState = { pass: number; last: number; scheduled: number };

/**
 * One look at the player's position (`pos`: ms, the intro counted once, then the time within the loop): a new pass
 * when it comes back to the start; and, `ahead` ms before the end of a pass (half the pass if it is shorter), the
 * next one to schedule — `scheduleIn`: in how many ms it starts.
 */
export function loopTick(s: LoopState, pos: number, introMs: number, loopMs: number, ahead: number): { state: LoopState; scheduleIn?: number } {
  if (pos < introMs) return { state: s };
  const into = pos - introMs;
  const pass = into + 1 < s.last ? s.pass + 1 : s.pass;
  const state = { pass, last: into, scheduled: s.scheduled };
  const left = loopMs - into;
  if (state.scheduled === pass && left <= Math.min(ahead, loopMs / 2)) return { state: { ...state, scheduled: pass + 1 }, scheduleIn: left };
  return { state };
}

/**
 * Where the music is (`pos` as above): during the count-in and a start in the middle (`partFrom`, up to `introMs`),
 * beats from that chord; after the intro, beats from the top of the grid (chord 0). `preMs`: the count-in.
 */
export function heardPosition(pos: number, o: { preMs: number; introMs: number; beatMs: number; partFrom: number }): { from: number; beat: number } {
  if (o.introMs > o.preMs && pos >= o.introMs) return { from: 0, beat: (pos - o.introMs) / o.beatMs };
  return { from: o.partFrom, beat: (pos - o.preMs) / o.beatMs };
}

/**
 * Phones (FS-97): the native players' own loop leaves a gap (iOS seeks back to the start). Two players relay each
 * other instead: `left` ms before the end of the one heard, look again 500 ms before it; then start the next one
 * `lead` ms early — its start latency.
 */
export function relayAim(left: number, lead: number): { lookAgainIn: number } | { startIn: number } {
  if (left > 600) return { lookAgainIn: left - 500 };
  return { startIn: Math.max(0, left - lead) };
}

/** The start latency, measured at each relay (`measured`: ms between play() and the sound), smoothed, 0 to 200 ms. */
export const nextLead = (lead: number, measured: number) => (lead + Math.max(0, Math.min(200, measured))) / 2;
