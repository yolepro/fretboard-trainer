/**
 * The mix (E7, Réglages › Audio): the guitar, the bass (and the synth pads), the drums and the clicks (metronome, count-in), each
 * with its own level (0…1), on top of the general volume. Kept here so the audio code reads it without React.
 */
export type MixLevels = { guitar: number; bass: number; drums: number; click: number };
export const mixLevels: MixLevels = { guitar: 1, bass: 1, drums: 0.6, click: 1 };
export function setMixLevels(l: MixLevels) {
  Object.assign(mixLevels, l);
}
