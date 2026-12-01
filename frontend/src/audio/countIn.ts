/**
 * The count-in (E2): `bars` bars of clicks at the tempo — the 1 accented — before an exercise that is played note by
 * note on timers (the grooves have theirs mixed into their sound: backing.ts). onCount(1…4) on each beat, then null.
 */
import { playClick } from "@/src/audio/sampler";
import { webAudioScheduling } from "@/src/audio/webAudio";

export function startCountIn(
  bars: number,
  tempo: number,
  volume: number,
  onCount: (n: number | null) => void,
  then: () => void,
  timers: ReturnType<typeof setTimeout>[],
) {
  const beats = Math.max(0, Math.round(bars)) * 4;
  if (!beats) {
    then();
    return;
  }
  const beat = 60000 / tempo;
  const t0 = Date.now() + 30;
  for (let k = 0; k < beats; k++) {
    // Web: on the audio clock (exact); iOS / Android: one player per beat of the bar (playClick(0…3)).
    if (webAudioScheduling) playClick(k % 4, volume * 0.7, t0 + k * beat);
    else timers.push(setTimeout(() => playClick(k % 4, volume * 0.7), k * beat));
    timers.push(setTimeout(() => onCount((k % 4) + 1), k * beat));
  }
  timers.push(
    setTimeout(() => {
      onCount(null);
      then();
    }, beats * beat),
  );
}
