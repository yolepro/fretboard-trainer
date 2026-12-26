/**
 * The tempo of every exercise that plays (E1 / E2): one button, one sheet — tempo (− + or typed), loop, metronome;
 * during the count-in the button shows the beat. Progressions, Notes guides, Shell voicings, Modes, Harmonie; Explorer
 * and S’exercer use the same sheet (TempoButton).
 */
import React from "react";
import { View } from "react-native";

import { TransportButton } from "@/src/components/TransportButton";
import type { CompingId } from "@/src/audio/comping";
import type { GrooveValue } from "@/src/components/GroovePicker";
import type { GrooveChoice } from "@/src/audio/groove";

type Props = {
  bpm: number;
  onBpm: (bpm: number) => void;
  loop: boolean;
  onLoop?: (v: boolean) => void;
  metronome: boolean;
  onMetronome: (v: boolean) => void;
  /** The count-in beat (1…4) while it plays. */
  count?: number | null;
  /** Under the tempo: the groove, « Préparation… »… */
  sub?: string;
  /** Landscape / narrow bars: the compound button. */
  compact?: boolean;
  /** The rhythm, in the panel (the screens that play one). */
  // `only`: the grooves this screen can play — passed on to the panel (1.134: it was lost here, so Modes and Shell
  // voicings offered the waltz in portrait).
  groove?: { value: GrooveValue; onChange: (g: GrooveValue) => void; noneName?: string; only?: GrooveChoice[] };
  /** How the jazz guitar comps (Improviser). */
  comping?: { value: CompingId; onChange: (id: CompingId) => void };
  testID?: string;
};

export const TEMPO_MIN = 40;
export const TEMPO_MAX = 220;

/** 1.123: the same button and panel as in landscape (TransportButton) — portrait shows it as a wide bar button. */
export function PlayTempo({ bpm, onBpm, loop, onLoop, metronome, onMetronome, count, sub, compact, groove, comping, testID = "tempo" }: Props) {
  const button = (
    <TransportButton
      testID={testID}
      variant={compact ? "compact" : "bar"}
      bpm={bpm}
      min={TEMPO_MIN}
      max={TEMPO_MAX}
      onBpm={onBpm}
      loop={loop}
      onLoop={onLoop}
      metronome={metronome}
      onMetronome={onMetronome}
      count={count}
      sub={sub}
      groove={groove}
      comping={comping}
    />
  );
  // The wide button fills its parent: here it gets a box of its own, as wide as the bar allows (1.125: no Rythmique
  // button any more), never pushing the play button out of the bar.
  return compact ? button : <View style={{ flex: 1, minWidth: 80, flexDirection: "row" }}>{button}</View>;
}
