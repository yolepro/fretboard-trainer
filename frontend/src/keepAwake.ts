// FS-52: the phone must not go to sleep while something plays or a challenge runs (the screen stays on).
// One hook for every screen; each use has its own tag, so two screens never switch each other off.
import { useEffect, useId } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

import { playingChanged } from "@/src/path/session";

/** While `active`, the screen stays on. */
export function useKeepAwakeWhile(active: boolean) {
  const tag = `fretstudio-${useId()}`;
  useEffect(() => {
    if (!active) return;
    playingChanged(true); // Mon parcours counts the time played
    activateKeepAwakeAsync(tag).catch(() => {
      // not available (old browser): the screen may sleep, nothing else breaks
    });
    return () => {
      playingChanged(false);
      try {
        void deactivateKeepAwake(tag);
      } catch {
        // ignore
      }
    };
  }, [active, tag]);
}
