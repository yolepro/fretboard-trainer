/**
 * « Reprendre » (E10): the exercises opened last (Explorer, S’exercer, Improviser), shown on the Accueil; touching one opens it
 * again, with its remembered settings (E9) and the working key (E8).
 */
import { useEffect, useRef } from "react";

import { cardOpened, type OpenTab } from "@/src/path/session";
import { SHARED, readPref, writePref } from "@/src/prefs";

import type { Recent } from "@/src/recent";

export { okRecent, type Recent } from "@/src/recent";
const KEY = "recent";
const MAX = 3;


/** An exercise was opened: first of the list. */
export function noteOpened(r: Recent) {
  cardOpened(r.tab, r.id); // Mon parcours: is it the step's card?
  const list = (readPref(SHARED, KEY) as Recent[] | undefined) ?? [];
  const rest = Array.isArray(list) ? list.filter((x) => !(x.tab === r.tab && x.id === r.id)) : [];
  writePref(SHARED, KEY, [r, ...rest].slice(0, MAX));
}

// The Accueil asks a tab to open an exercise; the tab (mounted, or mounting) does it.
type Asked = { tab: OpenTab; id: string; name?: string };
let pending: Asked | null = null;
const subs = new Set<() => void>();
export function requestOpen(r: Asked) {
  pending = r;
  subs.forEach((fn) => fn());
}
/** In a tab: opens the exercise the Accueil asked for. */
export function useOpenRequest(tab: OpenTab, open: (id: string) => void) {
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
