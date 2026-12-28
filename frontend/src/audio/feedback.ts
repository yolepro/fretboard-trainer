/** The levels of the answer sounds (sampler.ts plays them). Pure: feedback.test.ts. */
// The “wrong” sound is kept quieter so a mistake never feels harsh.
const FEEDBACK_GAIN = { success: 0.55, error: 0.6, found: 0.45, tick: 0.4 };
export type FeedbackKind = keyof typeof FEEDBACK_GAIN;
/** After a chord or an interval played by the app (FS-107): the ping was as loud as the whole chord. */
const OVER_GUITAR: Record<FeedbackKind, number> = { success: 0.4, error: 0.65, found: 0.4, tick: 0.4 };

/** `overGuitar`: the app's guitar has just played, at this level of the mix (Réglages › Audio) — the sound stays under it. */
export const feedbackVolume = (kind: FeedbackKind, volume: number, o: { overGuitar?: number } = {}): number =>
  volume * FEEDBACK_GAIN[kind] * (o.overGuitar === undefined ? 1 : OVER_GUITAR[kind] * o.overGuitar);
