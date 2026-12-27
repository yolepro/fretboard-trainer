/**
 * The choices made inside each exercise (key, tempo, groove, options…), kept from one visit to the next (E9 / FS-60).
 * One JSON object in storage, read once when the app starts; a screen reads it synchronously when it opens, so its
 * first render already has the user's values. Writes are grouped (one save 400 ms after the last change).
 */
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

import { mergeThirds, type Records } from "@/src/records";
import { storage } from "@/src/utils/storage";

const KEY = "exercisePrefs.v1";
type Prefs = Record<string, Record<string, unknown>>;
let cache: Prefs = {};
let saveTimer: ReturnType<typeof setTimeout> | null = null;
// The screens showing the same choice (the shared working key: Réglages and every exercise, all mounted in their
// tabs) hear each other's changes.
const listeners = new Map<string, Set<(v: unknown) => void>>();
const idOf = (screen: string, key: string) => `${screen}|${key}`;

/** The shared choices (E8): the working key, read and changed by Réglages and every exercise. */
export const SHARED = "shared";

/** Called once at start-up (SettingsProvider). */
let loaded = false;
const readyFns = new Set<() => void>();
/** True once the stored choices are read (a screen that must not show before them: the welcome screens). */
export function usePrefsReady() {
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    if (loaded) return setReady(true);
    const fn = () => setReady(true);
    readyFns.add(fn);
    return () => {
      readyFns.delete(fn);
    };
  }, []);
  return ready;
}
export async function loadPrefs() {
  const v = await storage.getItem(KEY, null);
  if (v && typeof v === "object" && !Array.isArray(v)) cache = { ...(v as Prefs), ...cache };
  loaded = true;
  // 1.84: Jazz is the starting groove — the « none » kept by the exercises (the old default) is forgotten once.
  if (!cache._meta?.jazz) {
    Object.values(cache).forEach((p) => {
      const g = p.groove as { style?: string } | undefined;
      if (g?.style === "none") delete p.groove;
    });
    cache._meta = { ...(cache._meta ?? {}), jazz: 1 };
    save();
  }
  // 1.88: Modes starts in the order of the scale — the « bright » kept from the old default is forgotten once.
  if (!cache._meta?.modesScale) {
    if (cache.modes?.order === "bright") delete cache.modes.order;
    cache._meta = { ...(cache._meta ?? {}), modesScale: 1 };
    save();
  }
  // 1.121: one saving for the whole app — the tempo, metronome, loop, rhythm, scale and speed trainer kept by each
  // exercise are forgotten once; the shared values start from Réglages › Exercices (the loop: off).
  if (!cache._meta?.shared121) {
    Object.entries(cache).forEach(([screen, p]) => {
      if (screen === SHARED || screen === "_meta") return;
      ["tempo", "metronome", "loop", "groove", "speed", "speedStep"].forEach((k) => delete p[k]);
      if (screen === "practice" || screen.startsWith("explorer:")) delete p.scale;
    });
    cache._meta = { ...(cache._meta ?? {}), shared121: 1 };
    save();
  }
  // 1.156: the thirds joined Gamme par intervalles — their best tempos follow, once.
  if (!cache._meta?.thirds156) {
    if (cache[SHARED]?.records) cache[SHARED] = { ...cache[SHARED], records: mergeThirds(cache[SHARED].records as Records) };
    cache._meta = { ...(cache._meta ?? {}), thirds156: 1 };
    save();
  }
  readyFns.forEach((fn) => fn());
  // The screens already open (the Accueil, at start-up) get the stored values now.
  listeners.forEach((fns, id) => {
    const [screen, key] = id.split("|");
    const value = cache[screen]?.[key];
    if (value !== undefined) fns.forEach((fn) => fn(value));
  });
}

/** Forgets every exercise's choices (Réglages). */
export function clearPrefs() {
  const shared = cache[SHARED];
  cache = shared ? { [SHARED]: shared } : {}; // the working key is a setting of its own (Réglages), not an exercise's
  storage.setItem(KEY, cache as never);
}

const save = () => {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => storage.setItem(KEY, cache as never), 400);
};

/** The same kind of value as the default (a number for a number, an object for an object…). */
const sameKind = (v: unknown, def: unknown) => (def === null ? true : Array.isArray(def) ? Array.isArray(v) : typeof v === typeof def && v !== null);

/**
 * useState, remembered per exercise: `screen` names the exercise, `key` the choice. `ok` rejects a stored value that
 * no longer makes sense (a scale that was renamed…): the default is used instead.
 */
export function usePref<T>(screen: string, key: string, def: T, ok?: (v: T) => boolean): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const s = cache[screen]?.[key];
    return s !== undefined && sameKind(s, def) && (!ok || ok(s as T)) ? (s as T) : def;
  });
  const echo = useRef(false); // a value heard from another screen: stored already, not sent back
  const current = useRef(value);
  current.current = value;
  const own = useRef<((v: unknown) => void) | null>(null);
  useEffect(() => {
    const id = idOf(screen, key);
    const fn = (v: unknown) => {
      if (Object.is(v, current.current)) return; // same value: no render, nothing to skip
      if (!sameKind(v, def) || (ok && !ok(v as T))) return; // a stored value that no longer makes sense
      echo.current = true;
      setValue(v as T);
    };
    own.current = fn;
    if (!listeners.has(id)) listeners.set(id, new Set());
    listeners.get(id)!.add(fn);
    return () => {
      listeners.get(id)?.delete(fn);
    };
  }, [screen, key]);
  useEffect(() => {
    if (echo.current) {
      echo.current = false;
      return;
    }
    if (!loaded) return; // before the stored values are read: nothing to store over them
    (cache[screen] ??= {})[key] = value;
    save();
    listeners.get(idOf(screen, key))?.forEach((fn) => fn !== own.current && fn(value)); // the others showing this choice
  }, [screen, key, value]);
  return [value, setValue];
}

/** Reads a choice outside React (the Accueil's recent exercises…). */
export const readPref = (screen: string, key: string): unknown => cache[screen]?.[key];
/** Writes a choice outside React: stored, and every screen showing it hears it. */
export function writePref(screen: string, key: string, value: unknown) {
  (cache[screen] ??= {})[key] = value;
  save();
  listeners.get(idOf(screen, key))?.forEach((fn) => fn(value));
}

/** A stored groove must be one the app knows. */
export const okGroove = (g: { style: string; guitar: boolean }) => ["rock", "jazz", "bossa", "funk", "valse", "ballade", "blues", "none"].includes(g.style) && typeof g.guitar === "boolean";
/** A pitch class. */
export const okPc = (n: number) => Number.isInteger(n) && n >= 0 && n < 12;
/** A tempo the screens accept. */
export const okTempo = (n: number) => Number.isFinite(n) && n >= 30 && n <= 300;
/** One of these ids. */
export const oneOf =
  <T,>(list: readonly T[]) =>
  (v: T) =>
    list.includes(v);
