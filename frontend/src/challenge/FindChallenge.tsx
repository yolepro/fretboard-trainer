// “Trouve le degré” / “Trouve la gamme” / “Trouve l’accord”: fill a position by playing (mic) or touching the notes.
// 1.135: the screen only assembles its parts —
//   useFindSetup (the settings, what is played) · useFindRun (a game: clock, rounds, mic, pause) · findRules.ts (the rules,
//   tested) · FindSetupView / FindRunView / FindDoneView / FindRotateView (what is shown).
import React from "react";

import { FindDoneView, FindRotateView, FindRunView } from "@/src/challenge/FindViews";
import { FindSetupView } from "@/src/challenge/FindSetupView";
import type { ChallengeKind } from "@/src/challenge/rounds";
import { useFindRun } from "@/src/challenge/useFindRun";
import { useFindSetup } from "@/src/challenge/useFindSetup";

type Props = {
  kind: ChallengeKind;
  onBack: () => void;
  preset?: "neck";
  /** Set up on the Défis card (Trouve la gamme): the game starts at once, and leaving it goes back to the library. */
  autoStart?: boolean;
};

export function FindChallenge({ kind, onBack, preset, autoStart }: Props) {
  const setup = useFindSetup(kind, preset);
  const run = useFindRun({ kind, play: setup.play, variant: setup.variant, onBack, autoStart });

  if (run.phase === "rotate") return <FindRotateView run={run} />;
  if (run.phase === "running" && run.round) return <FindRunView run={run} kind={kind} play={setup.play} />;
  if (run.phase === "done")
    return (
      <FindDoneView
        run={run}
        kind={kind}
        play={setup.play}
        onResults={() => {
          setup.setTab("results");
          run.setPhase("setup");
        }}
      />
    );
  return <FindSetupView kind={kind} setup={setup} run={run} onBack={onBack} />;
}
