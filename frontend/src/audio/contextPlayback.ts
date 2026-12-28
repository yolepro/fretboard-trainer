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
  createGain?: () => { gain: { setValueAtTime: (v: number, t: number) => unknown; linearRampToValueAtTime: (v: number, t: number) => unknown }; connect: (dest: never) => unknown };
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
/** stop(): at once — or `inMs` from now, fading out in `fadeMs` (the next sound takes over: handover.ts). */
export type ContextPlayback = { stop: (inMs?: number, fadeMs?: number) => void; positionMs: () => number; ended: () => boolean };

/** Plays at once: see prepareOnContext. */
export const playOnContext = (ctx: AudioCtxLike, mix: Float32Array, loop: boolean, onEnd: () => void, rate: number, introMs = 0): ContextPlayback =>
  prepareOnContext(ctx, mix, loop, onEnd, rate, introMs)(0);

/**
 * The sound ready to start: call the result with a delay (ms), exact to the sample.
 * `introMs` (looping only): heard once, then the rest loops; positionMs() counts it once: intro + time in the loop.
 */
export function prepareOnContext(ctx: AudioCtxLike, mix: Float32Array, loop: boolean, onEnd: () => void, rate: number, introMs = 0): (inMs: number) => ContextPlayback {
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
  const out = ctx.createGain?.();
  if (out) {
    src.connect(out as never);
    out.connect(ctx.destination as never);
  } else src.connect(ctx.destination as never);
  return (inMs) => {
    const t0 = ctx.currentTime + inMs / 1000;
    src.start(t0);
    let stopped = false;
    let over = false;
    src.onended = () => {
      over = true;
      if (!stopped) onEnd();
    };
    return {
      stop: (after = 0, fadeMs = 0) => {
        stopped = true;
        try {
          if (!after && !fadeMs) return src.stop();
          const at = ctx.currentTime + after / 1000;
          out?.gain.setValueAtTime(1, at);
          out?.gain.linearRampToValueAtTime(0, at + fadeMs / 1000);
          src.stop(at + fadeMs / 1000);
        } catch {
          // ignore
        }
      },
      positionMs: () => {
        const t = Math.max(0, (ctx.currentTime - t0) * 1000);
        return loop ? inLoop(t) : Math.min(t, durationMs);
      },
      ended: () => over || stopped,
    };
  };
}
