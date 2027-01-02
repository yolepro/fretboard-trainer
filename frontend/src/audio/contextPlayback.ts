/**
 * A mix played by an audio engine of the Web Audio kind — the browser's, or react-native-audio-api on the phones
 * (FS-97): an AudioBuffer the engine loops itself, to the sample (after the intro, a sound of its own). The phones' media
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
    onended: (() => void) | null | undefined;
    connect: (dest: never) => unknown;
    start: (when?: number) => void;
    stop: (when?: number) => void;
  };
};
/** stop(): at once — or `inMs` from now, fading out in `fadeMs` (the next sound takes over: handover.ts). */
export type ContextPlayback = { stop: (inMs?: number, fadeMs?: number) => void; positionMs: () => number; ended: () => boolean };

/**
 * The sound ready to start: call the result with a delay (ms), exact to the sample.
 * `introMs` (looping only): heard once, then the rest loops; positionMs() counts it once: intro + time in the loop.
 *
 * The intro and the loop are two sounds, the second starting on the very sample where the first ends. One sound with a
 * loopStart after the intro is enough for a browser, but react-native-audio-api 1.0.2 jumps into the loop at once when
 * it starts before loopStart: the count-in was never heard on the phones (1.184.2).
 */
export function prepareOnContext(ctx: AudioCtxLike, mix: Float32Array, loop: boolean, onEnd: () => void, rate: number, introMs = 0): (inMs: number) => ContextPlayback {
  if (ctx.state === "suspended") ctx.resume?.().catch(() => {});
  const durationMs = (mix.length / rate) * 1000;
  const cut = loop ? Math.round((Math.max(0, Math.min(introMs, durationMs - 50)) / 1000) * rate) : 0;
  const intro = (cut / rate) * 1000;
  const bodyMs = durationMs - intro;
  const inLoop = (t: number) => (t < intro ? t : intro + ((t - intro) % bodyMs));
  const out = ctx.createGain?.();
  out?.connect(ctx.destination as never);
  const sound = (x: Float32Array) => {
    const buf = ctx.createBuffer(1, x.length, rate);
    buf.copyToChannel(x, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect((out ?? ctx.destination) as never);
    return src;
  };
  // slice, not subarray: the phones' engine copies the whole memory behind the array.
  const before = cut ? sound(mix.slice(0, cut)) : null;
  const main = sound(cut ? mix.slice(cut) : mix);
  main.loop = loop;
  const all = before ? [before, main] : [main];
  return (inMs) => {
    const t0 = ctx.currentTime + inMs / 1000;
    before?.start(t0);
    main.start(t0 + cut / rate);
    let stopped = false;
    let over = false;
    main.onended = () => {
      over = true;
      if (!stopped) onEnd();
    };
    return {
      stop: (after = 0, fadeMs = 0) => {
        stopped = true;
        try {
          if (!after && !fadeMs) return all.forEach((s) => s.stop());
          const at = ctx.currentTime + after / 1000;
          out?.gain.setValueAtTime(1, at);
          out?.gain.linearRampToValueAtTime(0, at + fadeMs / 1000);
          all.forEach((s) => s.stop(at + fadeMs / 1000));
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
