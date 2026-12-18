// Onglet Improviser (FS-87) : les 4 familles (cadences, progressions tonales, modales, grilles), puis l'impro sur la
// progression choisie dans la famille ouverte.
import React, { useState } from "react";

import { Tour } from "@/src/help/Tour";
import { FAMILIES, type Family } from "@/src/music/progressions";
import { noteOpened, useOpenRequest } from "@/src/resume";
import { ImproScreen } from "@/src/screens/ImproScreen";
import { ImproviserHub } from "@/src/screens/ImproviserHub";
import { useTabReset } from "@/src/tabNav";

export default function ImproviserTab() {
  const [family, setFamily] = useState<Family | null>(null);
  const open = (f: Family) => {
    noteOpened({ tab: "improviser", id: f, name: FAMILIES.find((x) => x.id === f)!.name }); // the Accueil's « Reprendre »
    setFamily(f);
  };
  const back = () => setFamily(null);
  useTabReset("improviser", back); // the tab always opens on its 4 families (FS-36)
  useOpenRequest("improviser", (id) => {
    const f = FAMILIES.find((x) => x.id === id);
    if (f) open(f.id);
  });

  if (!family) return <ImproviserHub onPick={open} />;
  return (
    <>
      <ImproScreen key={family} family={family} onBack={back} />
      <Tour on="impro" />
    </>
  );
}
