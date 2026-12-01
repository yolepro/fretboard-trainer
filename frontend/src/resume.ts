/**
 * « Reprendre » (E10): the exercises opened last (Explorer and S’exercer), shown on the Accueil; touching one opens it
 * again, with its remembered settings (E9) and the working key (E8).
 */
import { useEffect, useRef } from "react";

import { SHARED, readPref, writePref } from "@/src/prefs";

export type Recent = { tab: "manche" | "doigte"; id: string; name: string };
const KEY = "recent";
const MAX = 3;

export const okRecent = (list: Recent[]) => Array.isArray(list) && list.every((r) => r && (r.tab === "manche" || r.tab === "doigte") && typeof r.id === "string" && typeof r.name === "string");

/** An exercise was opened: first of the list. */
export function noteOpened(r: Recent) {
  const list = (readPref(SHARED, KEY) as Recent[] | undefined) ?? [];
  const rest = Array.isArray(list) ? list.filter((x) => !(x.tab === r.tab && x.id === r.id)) : [];
  writePref(SHARED, KEY, [r, ...rest].slice(0, MAX));
}

// The Accueil asks a tab to open an exercise; the tab (mounted, or mounting) does it.
let pending: Recent | null = null;
const subs = new Set<() => void>();
export function requestOpen(r: Recent) {
  pending = r;
  subs.forEach((fn) => fn());
}
/** In a tab: opens the exercise the Accueil asked for. */
export function useOpenRequest(tab: Recent["tab"], open: (id: string) => void) {
  const ref = useRef(open);
  ref.current = open;
  useEffect(() => {
    const check = () => {
      if (pending?.tab !== tab) return;
      const id = pending.id;
      pending = null;
      ref.current(id);
    };
    check();
    subs.add(check);
    return () => {
      subs.delete(check);
    };
  }, [tab]);
}
