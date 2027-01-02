/**
 * FS-96: each song of Improviser › Grilles has its own key, tempo and rhythm — those of the usual records — and keeps
 * the changes made to it (only what differs from its defaults is stored, so going back to a default value clears the
 * change); « Réglages du morceau » clears them all. Pure: songs.test.ts. The other progressions share the app's key,
 * tempo and rhythm, as before.
 */
import type { GrooveChoice } from "@/src/audio/groove";

/** `key`: the MAJOR tonic, as everywhere in the catalogue (a minor song: its relative major — Gm is 10, B♭). */
export type SongDefaults = { key: number; tempo: number; groove: GrooveChoice };
export type SongTweaks = Partial<SongDefaults>;

export const SONG_DEFAULTS: Record<string, SongDefaults> = {
  blues: { key: 9, tempo: 100, groove: "blues" }, // A
  bluesjazz: { key: 5, tempo: 140, groove: "jazz" }, // F
  autumn: { key: 10, tempo: 140, groove: "jazz" }, // Gm
  bluebossa: { key: 3, tempo: 150, groove: "bossa" }, // Cm
  satindoll: { key: 0, tempo: 130, groove: "jazz" }, // C
  allofme: { key: 0, tempo: 160, groove: "jazz" }, // C
  bluesmin: { key: 3, tempo: 140, groove: "jazz" }, // Cm
  ipanema: { key: 5, tempo: 130, groove: "bossa" }, // F
  atrain: { key: 0, tempo: 180, groove: "jazz" }, // C, Medium Up Swing
};

export const isSong = (id: string) => id in SONG_DEFAULTS;

/** The song's settings as played: its defaults, with the changes made to it. */
export function songSettings(id: string, tweaks: SongTweaks): SongDefaults & { custom: boolean } {
  const d = SONG_DEFAULTS[id];
  const s = { ...d, ...tweaks };
  return { ...s, custom: s.key !== d.key || s.tempo !== d.tempo || s.groove !== d.groove };
}

/** The changes kept after `change`: a value back to the song's default is no longer a change. */
export function tweakSong(id: string, tweaks: SongTweaks, change: SongTweaks): SongTweaks {
  const d = SONG_DEFAULTS[id];
  const next: SongTweaks = { ...tweaks, ...change };
  (Object.keys(next) as (keyof SongDefaults)[]).forEach((k) => {
    if (next[k] === d[k]) delete next[k];
  });
  return next;
}

const GROOVE_IDS: GrooveChoice[] = ["rock", "jazz", "bossa", "funk", "valse", "ballade", "blues", "none"];
/** A stored value read back: anything damaged is refused (the song then plays its defaults). */
export const okTweaks = (t: SongTweaks) =>
  !!t &&
  typeof t === "object" &&
  (t.key === undefined || (Number.isInteger(t.key) && t.key >= 0 && t.key < 12)) &&
  (t.tempo === undefined || (typeof t.tempo === "number" && t.tempo >= 20 && t.tempo <= 400)) &&
  (t.groove === undefined || GROOVE_IDS.includes(t.groove));
