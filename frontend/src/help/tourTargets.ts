/**
 * The parts of the screen the guided tour (Tour) lights up, by name: a screen marks a view with `ref={tourRef(name)}`
 * and the tour measures it when its step comes. Kept apart from Tour so the tab bar can mark its items without an
 * import cycle.
 */
import type { View } from "react-native";

export type TourTarget = "title" | "theory-i" | "neck" | "pos-prev" | "pos-next" | "header" | "sheet-btn" | "tempo" | "playbar" | "loop" | "play" | "groove" | "tab-settings";

const nodes = new Map<TourTarget, View>();
const refs = new Map<TourTarget, (v: View | null) => void>();

/** A ref (the same function each render) that records the view under `name` while it is mounted. */
export function tourRef(name: TourTarget): (v: View | null) => void {
  let r = refs.get(name);
  if (!r) {
    r = (v) => {
      if (v) nodes.set(name, v);
      else nodes.delete(name);
    };
    refs.set(name, r);
  }
  return r;
}

export const tourNode = (name: TourTarget): View | undefined => nodes.get(name);
