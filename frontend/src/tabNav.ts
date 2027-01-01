// FS-36: what the tab bar does when a tab is pressed.
// - Every tab can register how to go back to its first page (useTabReset): pressing a tab always opens that page.
// - A challenge in progress registers a leave guard (useLeaveGuard): the tab bar pauses it and asks before leaving.
import { useEffect, useRef } from "react";

import { useKeepAwakeWhile } from "@/src/keepAwake";
import { requestOpen } from "@/src/resume";

export type TabRoute = "index" | "manche" | "doigte" | "improviser" | "ear"; // Réglages: a screen over the tabs (FS-87)
export type LeaveGuard = { pause: () => void; resume: () => void; quit: () => void };

const resets = new Map<string, () => void>();
let guard: LeaveGuard | null = null;

/** Registers how this tab goes back to its first page (its library). */
export function useTabReset(route: TabRoute, reset: () => void) {
  const ref = useRef(reset);
  ref.current = reset;
  useEffect(() => {
    const fn = () => ref.current();
    resets.set(route, fn);
    return () => {
      if (resets.get(route) === fn) resets.delete(route);
    };
  }, [route]);
}
export const resetTab = (route: string) => resets.get(route)?.();

type Router = { canDismiss: () => boolean; dismissAll: () => void; navigate: (href: never) => void };
/**
 * Opens a tab from anywhere. From a screen over the tabs (Réglages, an improvisation), that screen closes first:
 * navigating straight to a tab would open a second set of tabs over the first, and keep all its screens in memory.
 */
export function goToTab(router: Router, route: TabRoute) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate((route === "index" ? "/" : `/${route}`) as never);
}
/**
 * Opens a card from another tab. The tab first, then the card: asked for before, an improvisation (a screen over the
 * tabs) opened at once, and going to its tab closed it again when that tab had already been visited.
 */
export function openInTab(router: Router, r: { tab: Exclude<TabRoute, "index">; id: string; name?: string }) {
  goToTab(router, r.tab);
  requestOpen(r);
}
/** The time a screen over the tabs takes to close: on iOS a window (Modal) opened before that does not show. */
export const SCREEN_CLOSE_MS = 500;

/** While `active` (a challenge running), leaving through the tab bar first pauses it and asks for confirmation; the screen stays on. */
export function useLeaveGuard(active: boolean, handlers: LeaveGuard) {
  useKeepAwakeWhile(active); // FS-52: a running challenge keeps the screen on
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    if (!active) return;
    const g: LeaveGuard = { pause: () => ref.current.pause(), resume: () => ref.current.resume(), quit: () => ref.current.quit() };
    guard = g;
    return () => {
      if (guard === g) guard = null;
    };
  }, [active]);
}
export const currentGuard = () => guard;
