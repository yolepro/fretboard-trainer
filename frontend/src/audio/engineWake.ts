/**
 * Keeps the phones' audio engine (nativeAudio.ts) going. On an iPhone, expo-audio closes the phone's audio session a
 * moment after its last player stops (the background music leaving, a note, a short sound) without knowing about the
 * engine: the engine freezes, its clock with it, and goes on saying it is « running » — the metronome stayed on 1, with
 * no sound. So its clock is trusted, never its state. No native import here: tested with a fake engine.
 */
import type { AudioCtxLike } from "@/src/audio/contextPlayback";

export type EngineHost = {
  /** Opens the phone's audio session, and keeps it open. */
  openSession: () => Promise<unknown>;
  /** A new engine instead of one that does not start again; null: none. */
  renew: () => AudioCtxLike | null;
  sleep: (ms: number) => Promise<unknown>;
};

const STEP_MS = 10;
/** Whether the engine's clock moves, looked at for `forMs` at most. */
async function moves(ctx: AudioCtxLike, host: EngineHost, forMs: number): Promise<boolean> {
  const t = ctx.currentTime;
  for (let ms = 0; ms < forMs; ms += STEP_MS) {
    await host.sleep(STEP_MS);
    if (ctx.currentTime > t) return true;
  }
  return false;
}

/** The engine, really running — started again or replaced if needed —, or null: play without it. */
export async function engineAwake(ctx: AudioCtxLike, host: EngineHost): Promise<AudioCtxLike | null> {
  let c: AudioCtxLike | null = ctx;
  for (let attempt = 0; attempt < 3 && c; attempt++) {
    if (attempt === 2) c = host.renew();
    if (!c) return null;
    await host.openSession().catch(() => {});
    // The answer is not waited for: the clock tells.
    c.resume?.().catch(() => {});
    if (await moves(c, host, 400)) return c;
  }
  return null;
}

/** While a sound plays: `wake` is called when the clock has not moved for half a second (a phone call, the session closed). */
export function watchEngine(ctx: Pick<AudioCtxLike, "currentTime">, over: () => boolean, wake: () => void) {
  let last = ctx.currentTime;
  let still = 0;
  const timer = setInterval(() => {
    if (over()) return clearInterval(timer);
    const t = ctx.currentTime;
    still = t > last ? 0 : still + 1;
    last = t;
    if (still >= 2) {
      still = 0;
      wake();
    }
  }, 250);
}
