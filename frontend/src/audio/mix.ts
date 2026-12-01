/**
 * The mix (E7, Réglages › Audio): the guitar, the band (bass, drums, pads) and the clicks (metronome, count-in), each
 * with its own level (0…1), on top of the general volume. Kept here so the audio code reads it without React.
 */
export type MixLevels = { guitar: number; band: number; click: number };
export const mixLevels: MixLevels = { guitar: 1, band: 1, click: 1 };
export function setMixLevels(l: MixLevels) {
  Object.assign(mixLevels, l);
}
