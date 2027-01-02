/**
 * The phones' audio engine for the backing (FS-97): react-native-audio-api, a Web Audio engine — its loops are exact
 * to the sample. In a development build only: Expo Go does not have it, and the backing then
 * falls back on the media players relaying each other (pad.ts). The audio session stays expo-audio's (the mic, the
 * notes): the engine is told not to manage it.
 */
import { AppState, Platform, TurboModuleRegistry } from "react-native";
import { createAudioPlayer, setIsAudioActiveAsync, type AudioPlayer } from "expo-audio";

import type { AudioCtxLike } from "@/src/audio/contextPlayback";
import { engineAwake, watchEngine, type EngineHost } from "@/src/audio/engineWake";
import { initAudio } from "@/src/audio/sampler";

let ctx: AudioCtxLike | null | undefined;

export function nativeAudioContext(): AudioCtxLike | null {
  if (ctx !== undefined) return ctx;
  if (Platform.OS === "web") return (ctx = null);
  // Asked first, and not left to the catch below: a module that fails to load is reported as a fatal error by Metro
  // before anyone can catch it (« Failed to install react-native-audio-api », in Expo Go).
  if (!TurboModuleRegistry.get("AudioAPIModule")) return (ctx = null);
  return (ctx = create());
}

function create(): AudioCtxLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const api = require("react-native-audio-api");
    api.AudioManager?.disableSessionManagement?.();
    return new api.AudioContext() as AudioCtxLike;
  } catch {
    return null; // the engine did not start
  }
}

/**
 * While this player exists, expo-audio leaves the iPhone's audio session open (its `keepAudioSessionActive`): the other
 * players may stop, the engine goes on. A short silence, played once.
 */
let keeper: AudioPlayer | null = null;
const host: EngineHost = {
  openSession: async () => {
    await initAudio(); // heard with the silent switch on, as the other sounds
    if (Platform.OS !== "ios") return;
    if (!keeper) {
      keeper = createAudioPlayer(require("../../assets/sounds/silence.wav"), { keepAudioSessionActive: true });
      keeper.volume = 0;
      keeper.play();
    }
    await setIsAudioActiveAsync(true);
  },
  renew: () => {
    const old = ctx as (AudioCtxLike & { close?: () => Promise<unknown> }) | null | undefined;
    old?.close?.().catch(() => {});
    return (ctx = create());
  },
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

/** The engine, checked to be running; null: none, or it does not start — the media players play instead. */
export async function awakeEngine(): Promise<AudioCtxLike | null> {
  const engine = nativeAudioContext();
  if (!engine) return null;
  return (ctx = await engineAwake(engine, host));
}

/** Wakes the engine if it freezes while a sound plays. */
export function keepAwake(engine: AudioCtxLike, over: () => boolean) {
  watchEngine(engine, over, () => {
    if (AppState.currentState !== "active") return; // a call, another app: when the player comes back
    host.openSession().catch(() => {});
    engine.resume?.().catch(() => {});
  });
}

/** Whether the backing loops on the engine (a development build) — shown in Réglages › À propos. */
export const hasNativeEngine = () => nativeAudioContext() !== null;
