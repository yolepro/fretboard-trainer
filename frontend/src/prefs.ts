/**
 * The choices made inside each exercise (key, tempo, groove, options…), kept from one visit to the next (E9 / FS-60).
 * One JSON object in storage, read once when the app starts; a screen reads it synchronously when it opens, so its
 * first render already has the user's values. Writes are grouped (one save 400 ms after the last change).
 */
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

import { storage } from "@/src/utils/storage";

const KEY = "exercisePrefs.v1";
type Prefs = Record<string, Record<string, unknown>>;
let cache: Prefs = {};
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** Called once at start-up (SettingsProvider). */
export async function loadPrefs() {
  const v = await storage.getItem(KEY, null);
  if (v && typeof v === "object" && !Array.isArray(v)) cache = { ...(v as Prefs), ...cache };
}

/** Forgets every exercise's choices (Réglages). */
export function clearPrefs() {
  cache = {};
  storage.setItem(KEY, {});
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
  useEffect(() => {
    (cache[screen] ??= {})[key] = value;
    save();
  }, [screen, key, value]);
  return [value, setValue];
}

/** A stored groove must be one the app knows. */
export const okGroove = (g: { style: string; guitar: boolean }) => ["rock", "jazz", "none"].includes(g.style) && typeof g.guitar === "boolean";
/** A pitch class. */
export const okPc = (n: number) => Number.isInteger(n) && n >= 0 && n < 12;
/** A tempo the screens accept. */
export const okTempo = (n: number) => Number.isFinite(n) && n >= 30 && n <= 300;
/** One of these ids. */
export const oneOf =
  <T,>(list: readonly T[]) =>
  (v: T) =>
    list.includes(v);
