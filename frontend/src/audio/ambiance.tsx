/**
 * The background music (FS-121), for the whole app: it plays in the menus — Accueil, the lists, Réglages, Mon parcours —
 * and gives way as soon as a card is open, then goes on from where it was. One recording, one player (homeScore.ts is
 * its score). Off until it is asked for.
 */
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState, Platform } from "react-native";

import { initAudio } from "@/src/audio/sampler";
import { useSettings } from "@/src/settings";

const SOUND = require("../../assets/sounds/ambiance.mp3");
const FADE_MS = 400;
const LEVEL = 0.8; // of the general volume

/** What decides: it plays when it is wanted, allowed (a browser needs a first touch), in the foreground, and no card is open. */
export type Ambiance = { on: boolean; volume: number; cards: number; front: boolean; allowed: boolean };
export const shouldPlay = (a: Ambiance) => a.on && a.volume > 0 && a.cards === 0 && a.front && a.allowed;

const state: Ambiance = { on: false, volume: 0, cards: 0, front: true, allowed: Platform.OS !== "web" };
let player: AudioPlayer | null = null;
let level = 0; // what is heard now, 0…1
let playing = false;
let ramp: ReturnType<typeof setInterval> | null = null;

function update() {
  const want = shouldPlay(state);
  if (!want && !player) return;
  try {
    if (!player) {
      initAudio();
      player = createAudioPlayer(SOUND);
      player.loop = true;
    }
    if (want && !playing) {
      playing = true;
      player.volume = level * state.volume * LEVEL;
      player.play();
    }
  } catch {
    return;
  }
  // Up or down little by little, then paused once silent.
  if (ramp) clearInterval(ramp);
  const step = 40 / FADE_MS;
  ramp = setInterval(() => {
    level = want ? Math.min(1, level + step) : Math.max(0, level - step);
    try {
      player!.volume = level * state.volume * LEVEL;
      if (!want && level === 0) {
        player!.pause();
        playing = false;
      }
    } catch {
      // the player is gone
    }
    if (level === (want ? 1 : 0) && ramp) {
      clearInterval(ramp);
      ramp = null;
    }
  }, 40);
}
const set = (patch: Partial<Ambiance>) => {
  Object.assign(state, patch);
  update();
};

/** While `open` and on screen, the music is silent: a card, a game, a page with its own sounds. */
export function useQuiet(open: boolean) {
  useFocusEffect(
    useCallback(() => {
      if (!open) return;
      set({ cards: state.cards + 1 });
      return () => set({ cards: state.cards - 1 });
    }, [open]),
  );
}

/** Follows Réglages and the app's life; once, at the root. */
export function AmbianceHost() {
  const { settings } = useSettings();
  useEffect(() => set({ on: settings.homeMusic, volume: settings.volume }), [settings.homeMusic, settings.volume]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => set({ front: s !== "background" }));
    // A browser lets no sound out before the page has been touched: the first touch, anywhere, starts it.
    const touched = () => set({ allowed: true });
    const web = Platform.OS === "web" && typeof window !== "undefined";
    if (web) ["pointerup", "keydown"].forEach((e) => window.addEventListener(e, touched, { once: true }));
    return () => {
      sub.remove();
      if (web) ["pointerup", "keydown"].forEach((e) => window.removeEventListener(e, touched));
    };
  }, []);
  return null;
}
