/**
 * The phones' audio engine for the backing (FS-97): react-native-audio-api, a Web Audio engine — its loops are exact
 * to the sample. In a development build only: Expo Go does not have it, and the backing then
 * falls back on the media players relaying each other (pad.ts). The audio session stays expo-audio's (the mic, the
 * notes): the engine is told not to manage it.
 */
import { Platform, TurboModuleRegistry } from "react-native";

import type { AudioCtxLike } from "@/src/audio/contextPlayback";

let ctx: AudioCtxLike | null | undefined;

export function nativeAudioContext(): AudioCtxLike | null {
  if (ctx !== undefined) return ctx;
  if (Platform.OS === "web") return (ctx = null);
  // Asked first, and not left to the catch below: a module that fails to load is reported as a fatal error by Metro
  // before anyone can catch it (« Failed to install react-native-audio-api », in Expo Go).
  if (!TurboModuleRegistry.get("AudioAPIModule")) return (ctx = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const api = require("react-native-audio-api");
    api.AudioManager?.disableSessionManagement?.();
    ctx = new api.AudioContext() as AudioCtxLike;
  } catch {
    ctx = null; // the engine did not start
  }
  return ctx;
}

/** Whether the backing loops on the engine (a development build) — shown in Réglages › À propos. */
export const hasNativeEngine = () => nativeAudioContext() !== null;
