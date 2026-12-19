/**
 * A mix played by an audio engine of the Web Audio kind — the browser's, or react-native-audio-api on the phones
 * (FS-97): an AudioBuffer the engine loops itself, to the sample (after the intro: loopStart). The phones' media
 * players cannot loop without a gap. No native import here: tested with a fake context (contextPlayback.test.ts).
 */
export type AudioCtxLike = {
  readonly currentTime: number;
  readonly destination: unknown;
  state?: string;
  resume?: () => Promise<unknown>;
  createBuffer: (channels: number, length: number, sampleRate: number) => { readonly duration: number; copyToChannel: (src: Float32Array, ch: number) => void };
  createBufferSource: () => {
    buffer: unknown;
    loop: boolean;
    loopStart: number;
    loopEnd: number;
    onended: (() => void) | null | undefined;
    connect: (dest: never) => unknown;
    start: (when?: number) => void;
    stop: (when?: number) => void;
  };
};
export type ContextPlayback = { stop: () => void; positionMs: () => number };

/** `introMs` (looping only): heard once, then the rest loops; positionMs() counts it once: intro + time in the loop. */
export function playOnContext(ctx: AudioCtxLike, mix: Float32Array, loop: boolean, onEnd: () => void, rate: number, introMs = 0): ContextPlayback {
  if (ctx.state === "suspended") ctx.resume?.().catch(() => {});
  const durationMs = (mix.length / rate) * 1000;
  const intro = loop ? Math.max(0, Math.min(introMs, durationMs - 50)) : 0;
  const bodyMs = durationMs - intro;
  const inLoop = (t: number) => (t < intro ? t : intro + ((t - intro) % bodyMs));
  const buf = ctx.createBuffer(1, mix.length, rate);
  buf.copyToChannel(mix, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = loop;
  if (loop && intro) {
    src.loopStart = intro / 1000;
    src.loopEnd = buf.duration;
  }
  src.connect(ctx.destination as never);
  const t0 = ctx.currentTime;
  src.start();
  let stopped = false;
  src.onended = () => {
    if (!stopped) onEnd();
  };
  return {
    stop: () => {
      stopped = true;
      try {
        src.stop();
      } catch {
        // ignore
      }
    },
    positionMs: () => {
      const t = (ctx.currentTime - t0) * 1000;
      return loop ? inLoop(t) : Math.min(t, durationMs);
    },
  };
}
