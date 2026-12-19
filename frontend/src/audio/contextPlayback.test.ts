// FS-97 : la boucle sans couture — le son confié au moteur audio (le navigateur, ou react-native-audio-api sur
// téléphone), qui boucle à l'échantillon près, le décompte joué une fois avant.
import { playOnContext } from "@/src/audio/contextPlayback";

function fakeCtx() {
  const made: { src?: Record<string, unknown>; data?: Float32Array; started?: number } = {};
  const ctx = {
    currentTime: 10,
    state: "running",
    destination: {},
    createBuffer: (_ch: number, length: number, sampleRate: number) => {
      const data = new Float32Array(length);
      return { duration: length / sampleRate, length, sampleRate, copyToChannel: (s: Float32Array) => data.set(s), getChannelData: () => data, _data: data };
    },
    createBufferSource: () => {
      const src: Record<string, unknown> = { loop: false, loopStart: 0, loopEnd: 0, connect: () => {}, start: () => (made.started = ctx.currentTime), stop: () => {} };
      made.src = src;
      return src;
    },
  };
  return { ctx, made };
}

describe("La lecture confiée au moteur audio", () => {
  test("en boucle avec un décompte de 2 s : la boucle part après lui, jusqu’à la fin du son", () => {
    const { ctx, made } = fakeCtx();
    const mix = new Float32Array(1000).fill(0.5); // 10 s à 100 Hz
    const p = playOnContext(ctx as never, mix, true, () => {}, 100, 2000)!;
    expect(made.src!.loop).toBe(true);
    expect(made.src!.loopStart).toBe(2);
    expect(made.src!.loopEnd).toBe(10);
    expect((made.src!.buffer as { _data: Float32Array })._data[999]).toBe(0.5); // le son est bien copié
    // la position : le décompte compté une fois, puis le temps dans la boucle
    ctx.currentTime = 10 + 1.5;
    expect(p.positionMs()).toBe(1500);
    ctx.currentTime = 10 + 11;
    expect(p.positionMs()).toBe(3000); // 2 s + (11 − 2) mod 8
  });

  test("sans boucle : la position s’arrête à la fin, la fin est signalée", () => {
    const { ctx, made } = fakeCtx();
    let ended = 0;
    const p = playOnContext(ctx as never, new Float32Array(500), false, () => ended++, 100, 0)!;
    expect(made.src!.loop).toBe(false);
    ctx.currentTime = 30;
    expect(p.positionMs()).toBe(5000);
    (made.src!.onended as () => void)();
    expect(ended).toBe(1);
    p.stop();
    (made.src!.onended as () => void)();
    expect(ended).toBe(1); // arrêté à la main : pas de « fin »
  });
});
