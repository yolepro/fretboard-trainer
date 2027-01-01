/**
 * The quiet piece of the Accueil (FS-119): sixteen bars of bossa, ours, played by the app's own band — the double
 * bass, the brushes of the kit and the classical guitar, with a few notes of melody on top. Off until asked for; it
 * stops when the Accueil is left or the app goes to the background.
 */
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

import { renderSwing } from "@/src/audio/backing";
import { pluck, softPeaks } from "@/src/audio/band";
import { grooveHits } from "@/src/audio/groove";
import { mixLevels } from "@/src/audio/mix";
import { playPads, type PadPlayback } from "@/src/audio/pad";
import { bossaStrokes, fromTheOne } from "@/src/audio/phrasing";
import { improChords } from "@/src/music/impro";
import { progressionById, type Progression } from "@/src/music/progressions";
import { pcOf } from "@/src/music/theory";

export const TEMPO = 112;
const KEY = 7; // G
/** One chord a bar. */
export const STEPS: Progression["steps"] = [
  [0, "", "∆7", "I"], [9, "m", "m7", "vi"], [2, "m", "m7", "ii"], [7, "", "7", "V"],
  [4, "m", "m7", "iii"], [9, "m", "m7", "vi"], [2, "m", "m7", "ii"], [7, "", "7", "V"],
  [5, "", "∆7", "IV"], [7, "", "7", "V"], [4, "m", "m7", "iii"], [9, "m", "m7", "vi"],
  [2, "m", "m7", "ii"], [7, "", "7", "V"], [0, "", "∆7", "I"], [7, "", "7", "V"],
];
/** The melody: [bar, beat, how long in beats, half steps above the G of the third string]. It leaves room: some bars rest. */
export const MELODY: [number, number, number, number][] = [
  [0, 0.5, 1.5, 11], [0, 2, 2, 7], [1, 0.5, 3, 12],
  [2, 0.5, 1.5, 9], [2, 2, 2, 5], [3, 0.5, 3, 11],
  [5, 0, 1.5, 16], [5, 1.5, 2.5, 12], [6, 0.5, 1, 12], [6, 1.5, 2, 9], [7, 0.5, 3, 5],
  [8, 0.5, 1.5, 12], [8, 2, 2, 16], [9, 0.5, 3, 14],
  [10, 0.5, 1.5, 11], [10, 2, 2, 7], [11, 0.5, 3, 4],
  [12, 0.5, 1, 5], [12, 1.5, 2, 9], [13, 0, 1.5, 11], [13, 1.5, 2, 5], [14, 0, 3.5, 7],
];
export const melodyMidi = (up: number) => 55 + up;

export const homeChords = () => improChords({ ...progressionById("cycle"), id: "home", steps: STEPS } as Progression, KEY);

/** The whole piece, once: it loops without a seam. */
export function renderHomeMusic(volume: number): { mix: Float32Array; rate: number } {
  const chords = homeChords();
  const beats = chords.map(() => 4);
  const strokes = bossaStrokes(chords, beats);
  const r = renderSwing({
    style: "bossa",
    tempo: TEMPO,
    metronome: false,
    volume: volume * 0.6, // in the background
    chords: chords.map((c, i) => ({
      root: c.root,
      tones: [pcOf(c.third - c.root), 7, pcOf(c.seventh - c.root)],
      beats: 4,
      hits: grooveHits("bossa", 4, TEMPO, i * 4),
      comp: null,
      strokes: i ? strokes[i] : fromTheOne(strokes[i]),
    })),
  });
  const beat = (60 / TEMPO) * r.rate;
  const gain = volume * mixLevels.guitar * 0.75;
  MELODY.forEach(([bar, at, len, up], i) => {
    const from = Math.round((bar * 4 + at) * beat);
    pluck(r.mix, r.rate, "nylon", melodyMidi(up), { at: from, end: from + Math.round(len * beat), tau: 0.12, gain, firm: false, take: i, wrap: 0 });
  });
  softPeaks(r.mix);
  return { mix: r.mix, rate: r.rate };
}

export type HomeMusicState = "off" | "preparing" | "playing";
/** Plays it while the Accueil is on screen and `on`. */
export function useHomeMusic(on: boolean, volume: number): HomeMusicState {
  const [state, setState] = useState<HomeMusicState>("off");
  useFocusEffect(
    useCallback(() => {
      if (!on || !volume) return;
      let gone = false;
      let pad: PadPlayback | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const stop = () => {
        if (timer) clearTimeout(timer);
        timer = null;
        pad?.stop(0, 350);
        pad = null;
        setState("off");
      };
      const start = () => {
        if (timer || pad) return;
        setState("preparing");
        // The screen first: mixing takes a moment on a phone.
        timer = setTimeout(async () => {
          const mine = timer;
          const { mix, rate } = renderHomeMusic(volume);
          const p = await playPads(mix, true, () => {}, rate).catch(() => null);
          if (gone || timer !== mine) return p?.stop();
          timer = null;
          pad = p;
          setState(p ? "playing" : "off");
        }, 500);
      };
      start();
      const sub = AppState.addEventListener("change", (s) => (s === "active" ? start() : stop()));
      return () => {
        gone = true;
        sub.remove();
        stop();
      };
    }, [on, volume]),
  );
  return state;
}
