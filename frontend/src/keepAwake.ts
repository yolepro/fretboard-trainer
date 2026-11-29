// FS-52: the phone must not go to sleep while something plays or a challenge runs (the screen stays on).
// One hook for every screen; each use has its own tag, so two screens never switch each other off.
import { useEffect, useId } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

/** While `active`, the screen stays on. */
export function useKeepAwakeWhile(active: boolean) {
  const tag = `fretstudio-${useId()}`;
  useEffect(() => {
    if (!active) return;
    activateKeepAwakeAsync(tag).catch(() => {
      // not available (old browser): the screen may sleep, nothing else breaks
    });
    return () => {
      try {
        void deactivateKeepAwake(tag);
      } catch {
        // ignore
      }
    };
  }, [active, tag]);
}
