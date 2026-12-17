/**
 * 1.121 — One saving for the whole app: the key, the scale and the playback (tempo, metronome, loop, rhythm, pace,
 * speed trainer) are the same in every exercise; change them in one, they are changed everywhere (and in Réglages ›
 * Exercices). Each screen keeps only the choices that exist nowhere else (Impro's targets, Modes' order…).
 * The defaults: Réglages › Exercices (tempo, metronome, rhythm); the loop is off.
 */
import { usePref, SHARED, okGroove, okTempo } from "@/src/prefs";
import { useSettings } from "@/src/settings";
import { SCALES } from "@/src/music/theory";
import type { GrooveValue } from "@/src/components/GroovePicker";

export function useSharedTempo() {
  const { settings } = useSettings();
  return usePref(SHARED, "tempo", settings.startTempo, okTempo);
}
/** The shared tempo seen by a screen that plays only between `min` and `max` (the stored value is left as it is). */
export const clampTempo = (bpm: number, min: number, max: number) => Math.max(min, Math.min(max, bpm));

export function useSharedMetronome() {
  const { settings } = useSettings();
  return usePref(SHARED, "metronome", settings.startMetronome);
}
export function useSharedLoop() {
  return usePref(SHARED, "loop", false);
}
export function useSharedGroove() {
  const { settings } = useSettings();
  return usePref<GrooveValue>(SHARED, "groove", { style: settings.startGroove, guitar: true }, okGroove);
}
export function useSharedScale() {
  return usePref<string>(SHARED, "scale", "major", (id) => SCALES.some((s) => s.id === id));
}
