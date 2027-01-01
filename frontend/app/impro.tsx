// Improviser › une famille (FS-87, mode expert) : l'impro en plein écran, par-dessus les onglets — le manche et la
// grille, rien d'autre. Ouvert depuis l'onglet Improviser (`?family=cadence|tonal|modal|grid`).
import React from "react";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuiet } from "@/src/audio/ambiance";
import { Tour } from "@/src/help/Tour";
import { FAMILIES } from "@/src/music/progressions";
import { ImproScreen } from "@/src/screens/ImproScreen";

export default function ImproRoute() {
  useQuiet(true); // no background music over an improvisation
  const router = useRouter();
  const { family } = useLocalSearchParams<{ family?: string }>();
  const f = FAMILIES.find((x) => x.id === family)?.id ?? "cadence";
  const back = () => (router.canGoBack() ? router.back() : router.replace("/improviser" as never));
  return (
    <>
      <ImproScreen key={f} family={f} onBack={back} />
      <Tour on="impro" />
    </>
  );
}
