/**
 * The tempo of every exercise that plays (E1 / E2): one button, one sheet — tempo (− + or typed), loop, metronome;
 * during the count-in the button shows the beat. Progressions, Notes guides, Shell voicings, Modes, Harmonie; Explorer
 * and S’exercer use the same sheet (TempoButton).
 */
import React from "react";
import { View } from "react-native";

import { TempoButton } from "@/src/components/TempoSheet";
import { useSettings } from "@/src/settings";

type Props = {
  bpm: number;
  onBpm: (bpm: number) => void;
  loop: boolean;
  onLoop: (v: boolean) => void;
  metronome: boolean;
  onMetronome: (v: boolean) => void;
  /** The count-in beat (1…4) while it plays. */
  count?: number | null;
  /** Under the tempo: the groove, « Préparation… »… */
  sub?: string;
  /** Landscape / narrow bars: the round button. */
  compact?: boolean;
  testID?: string;
};

export const TEMPO_MIN = 40;
export const TEMPO_MAX = 220;

export function PlayTempo({ bpm, onBpm, loop, onLoop, metronome, onMetronome, count, sub, compact, testID }: Props) {
  const { settings } = useSettings();
  // The wide button fills its parent: here it gets a box of its own, so it never pushes the play button out of the bar
  // (the transports are rows sized by their content). Narrow bars and landscape headers: the round button.
  const button = (
    <TempoButton
      testID={testID}
      variant={compact ? "round" : "bar"}
      bpm={bpm}
      min={TEMPO_MIN}
      max={TEMPO_MAX}
      defaultBpm={settings.startTempo}
      onBpm={onBpm}
      loop={loop}
      onLoop={onLoop}
      metronome={metronome}
      onMetronome={onMetronome}
      count={count}
      subLabel={sub}
      playbackInSheet={false} // loop and metronome are buttons of the bar (FS-65)
    />
  );
  return compact ? button : <View style={{ width: 132, flexShrink: 1, minWidth: 80 }}>{button}</View>;
}
