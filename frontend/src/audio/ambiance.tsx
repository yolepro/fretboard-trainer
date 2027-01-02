/**
 * The background music (FS-121), for the whole app: it plays in the menus — Accueil, the lists, Réglages, Mon parcours —
 * and gives way as soon as a card is open, then goes on from where it was. Two recordings, the
 * menus' bossa and the blues of the Défis tab, each with its player (scores: homeScore.ts, gameScore.ts). Off until it is
 * asked for.
 */
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState, Platform } from "react-native";

import { initAudio } from "@/src/audio/sampler";
import { useSettings } from "@/src/settings";

/** « menus »: the bossa, everywhere; « defis »: the fast blues of the Défis tab and of Mon parcours (gameScore.ts). */
export type Track = "menus" | "defis";
const SOUNDS: Record<Track, number> = { menus: require("../../assets/sounds/ambiance.mp3"), defis: require("../../assets/sounds/defis.mp3") };
const TRACKS: Track[] = ["menus", "defis"];
const FADE_MS = 400;
const LEVEL = 0.8; // of the general volume

/** What decides: it plays when it is wanted, allowed (a browser needs a first touch), in the foreground, and no card is open. */
export type Ambiance = { on: boolean; volume: number; cards: number; front: boolean; allowed: boolean; track: Track };
/** The piece to play now, or none. */
export const pieceFor = (a: Ambiance): Track | null => (a.on && a.volume > 0 && a.cards === 0 && a.front && a.allowed ? a.track : null);

const state: Ambiance = { on: false, volume: 0, cards: 0, front: true, allowed: Platform.OS !== "web", track: "menus" };
/** Each piece has its player, made the first time it is heard; `level`: what is heard of it now, 0…1. */
const players = new Map<Track, { player: AudioPlayer; level: number; playing: boolean }>();
let ramp: ReturnType<typeof setInterval> | null = null;

function update() {
  const wanted = pieceFor(state);
  if (!wanted && !players.size) return;
  try {
    if (wanted) {
      let p = players.get(wanted);
      if (!p) {
        initAudio();
        const player = createAudioPlayer(SOUNDS[wanted]);
        player.loop = true;
        p = { player, level: 0, playing: false };
        players.set(wanted, p);
      }
      if (!p.playing) {
        p.playing = true;
        p.player.volume = p.level * state.volume * LEVEL;
        p.player.play();
      }
    }
  } catch {
    return;
  }
  // One comes up little by little while the other goes down, then pauses once silent: it will go on from there.
  if (ramp) clearInterval(ramp);
  const step = 40 / FADE_MS;
  ramp = setInterval(() => {
    let moving = false;
    for (const t of TRACKS) {
      const p = players.get(t);
      if (!p) continue;
      const to = t === wanted ? 1 : 0;
      p.level = to ? Math.min(1, p.level + step) : Math.max(0, p.level - step);
      if (p.level !== to) moving = true;
      try {
        if (p.playing) p.player.volume = p.level * state.volume * LEVEL;
        if (!to && p.level === 0 && p.playing) {
          p.playing = false;
          p.player.pause();
        }
      } catch {
        // the player is gone
      }
    }
    if (!moving && ramp) {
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

/** The piece of this tab, from when it is shown until another tab is (Réglages, opened from it, keep it). */
export function useTrack(track: Track) {
  useFocusEffect(useCallback(() => set({ track }), [track]));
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
