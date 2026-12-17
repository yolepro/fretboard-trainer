/**
 * A screen's « Théorie » page (aide): `onTitle` for its header (absent when the page is not written) and `page`,
 * the full-screen page to render once in the screen, in both orientations.
 */
import React, { useState } from "react";

import { hasTheory } from "@/src/help/theory";
import { TheoryScreen } from "@/src/help/TheoryScreen";

export function useTheory(id: string | undefined) {
  const [open, setOpen] = useState(false);
  const ok = !!id && hasTheory(id);
  return {
    onTitle: ok ? () => setOpen(true) : undefined,
    page: <TheoryScreen id={open && ok ? id! : null} onClose={() => setOpen(false)} />,
  };
}
