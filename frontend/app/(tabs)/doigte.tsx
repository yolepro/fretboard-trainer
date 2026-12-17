// Onglet S'exercer : la bibliothèque d'exercices, et l'écran de la carte ouverte.
// L'exercice lui-même est dans src/screens/PracticeScreen.tsx ; ses réglages restent ici, d'une visite à l'autre.
import React, { useState } from "react";

import { ExerciseLibrary, PRESETS, type ExercisePreset } from "@/src/components/ExerciseLibrary";
import { Tour } from "@/src/help/Tour";
import { noteOpened, useOpenRequest } from "@/src/resume";
import { GuidesScreen } from "@/src/screens/GuidesScreen";
import { ImproScreen } from "@/src/screens/ImproScreen";
import { ModesScreen } from "@/src/screens/ModesScreen";
import { PracticeScreen } from "@/src/screens/PracticeScreen";
import { usePracticeSettings } from "@/src/screens/practice/usePracticeSettings";
import { useTabReset } from "@/src/tabNav";
import { ShellsScreen } from "@/src/screens/ShellsScreen";

type View = "library" | "exercise" | "modes" | "guides" | "shells" | "impro";

export default function FingeringScreen() {
  const s = usePracticeSettings();
  // The tab opens on the exercise library; a card opens the exercise screen, set for that exercise.
  const [view, setView] = useState<View>("library");
  // Each card opened starts its exercise afresh (stopped, no pause kept): a new screen.
  const [opened, setOpened] = useState(0);

  const pickPreset = (p: ExercisePreset) => {
    noteOpened({ tab: "doigte", id: p.id, name: p.name }); // the Accueil's « Reprendre » (E10)
    s.applyPreset(p);
    if (p.subject === "modes" || p.subject === "guides" || p.subject === "shells" || p.subject === "impro") {
      setView(p.subject);
      return;
    }
    setOpened((n) => n + 1);
    setView("exercise");
  };
  // Leaving the exercise stops it and resets it (its screen goes away).
  const backToLibrary = () => setView("library");
  useTabReset("doigte", backToLibrary); // the S’exercer tab always opens on the library (FS-36)
  // The Accueil's « Reprendre » (E10): opens the exercise it names.
  useOpenRequest("doigte", (id) => {
    const p = PRESETS.find((x) => x.id === id);
    if (p) pickPreset(p);
  });

  if (view === "library") return <ExerciseLibrary currentId={s.presetId} onPick={pickPreset} />;
  if (view === "modes") return <ModesScreen onBack={backToLibrary} />;
  if (view === "guides") return <GuidesScreen onBack={backToLibrary} />;
  if (view === "shells") return <ShellsScreen onBack={backToLibrary} />;
  if (view === "impro")
    return (
      <>
        <ImproScreen onBack={backToLibrary} />
        <Tour on="impro" />
      </>
    );
  return <PracticeScreen key={opened} s={s} onBack={backToLibrary} />;
}
