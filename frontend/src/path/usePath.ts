/** Mon parcours, in the screens: the progress, and opening a step or the end of one. */
import { useRouter } from "expo-router";

import { busily } from "@/src/busy";
import type { PathStep } from "@/src/path/levels";
import { NO_PATH, okPath, type PathState } from "@/src/path/progress";
import { PATH_KEY, closeFinished, startStep } from "@/src/path/session";
import { SHARED, usePref, writePref } from "@/src/prefs";
import { requestOpen } from "@/src/resume";
import { goToTab, resetTab } from "@/src/tabNav";

export const usePathState = () => usePref<PathState>(SHARED, PATH_KEY, NO_PATH, okPath)[0];

export function usePathNav() {
  const router = useRouter();
  return {
    /** « Commencer »: the step's choices are set, then its card opens in its tab. */
    launch: (s: PathStep) => {
      const { open } = s;
      if (!open) return;
      busily(() => {
        startStep(s.id);
        open.prefs?.forEach((p) => writePref(p.screen, p.key, p.value));
        goToTab(router, open.tab); // first: it closes the path's own screen, not the one about to open
        requestOpen({ tab: open.tab, id: open.id });
      });
    },
    /** From the banner: the exercise stops, and what comes next is shown. */
    showDone: (s: PathStep) => {
      closeFinished();
      if (router.canDismiss()) router.dismissAll();
      if (s.open) resetTab(s.open.tab);
      router.push(`/parcours?step=${s.id}&view=done` as never);
    },
  };
}
