// Onglet Improviser (FS-87) : les 4 familles (cadences, progressions tonales, modales, grilles). Une famille ouvre
// l'impro en plein écran (app/impro.tsx, mode expert), par-dessus les onglets.
import React, { useState } from "react";
import { useRouter } from "expo-router";

import { useTrack } from "@/src/audio/ambiance";
import { busily } from "@/src/busy";
import { FAMILIES, type Family } from "@/src/music/progressions";
import { noteOpened, useOpenRequest } from "@/src/resume";
import { ImproviserHub } from "@/src/screens/ImproviserHub";

export default function ImproviserTab() {
  useTrack("menus");
  const router = useRouter();
  const [last, setLast] = useState<Family | null>(null); // the family last opened: highlighted on return
  const open = (f: Family) => {
    setLast(f);
    noteOpened({ tab: "improviser", id: f, name: FAMILIES.find((x) => x.id === f)!.name }); // the Accueil's « Reprendre »
    router.push(`/impro?family=${f}` as never);
  };
  useOpenRequest("improviser", (id) => {
    const f = FAMILIES.find((x) => x.id === id);
    if (f) open(f.id);
  });
  return <ImproviserHub current={last} onPick={(f) => busily(() => open(f))} />;
}
