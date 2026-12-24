// Changer de mode pendant la lecture (FS-103) : le son en cours va au bout de sa mesure, le suivant part sur le 1.
import { prepareOnContext } from "@/src/audio/contextPlayback";
import { handOver, untilBar } from "@/src/audio/handover";

const BAR = 3000; // 4 temps à 80

describe("La fin de la mesure", () => {
  test("au 3e temps d’une mesure à 80 : encore 2 temps ; pendant le décompte : jusqu’à sa fin", () => {
    expect(untilBar(1500, 0, BAR)).toBe(1500);
    expect(untilBar(4 * BAR + 750, 0, BAR)).toBe(2250);
    expect(untilBar(1000, BAR, BAR)).toBe(2000);
    expect(untilBar(2 * BAR, BAR, BAR)).toBe(0);
  });

  test("à tous les tempos, en 4/4 et en valse, le changement tombe sur une barre de mesure", () => {
    for (let bpm = 30; bpm <= 240; bpm += 7)
      for (const beats of [3, 4]) {
        const bar = (beats * 60000) / bpm;
        for (const pre of [0, bar, 2 * bar])
          for (let pos = 0; pos < 5 * bar; pos += 137) {
            const left = untilBar(pos, pre, bar);
            const bars = (pos + left - pre) / bar;
            expect(Math.abs(bars - Math.round(bars))).toBeLessThan(1e-6);
            expect(left).toBeGreaterThanOrEqual(0);
            expect(left).toBeLessThanOrEqual(Math.max(bar, pre));
          }
      }
  });
});

describe("Le passage de relais", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const heard = (from: number) => {
    const t0 = Date.now();
    return { positionMs: () => from + Date.now() - t0, ended: () => false };
  };

  test("il attend la fin de la mesure, et rend la main juste avant (le temps de lancer le son suivant)", async () => {
    let got: number | null | undefined;
    const t0 = Date.now();
    handOver(heard(400), { preMs: 0, barMs: BAR }, 100, () => true).then((x) => (got = x));
    await jest.advanceTimersByTimeAsync(2400);
    expect(got).toBeUndefined(); // la rythmique tourne encore
    await jest.advanceTimersByTimeAsync(200);
    expect(got!).toBeGreaterThan(0);
    expect(got!).toBeLessThanOrEqual(100);
    expect(Date.now() - t0).toBe(2600);
  });

  test("un autre choix entre-temps, ou Stop : ce relais est abandonné", async () => {
    let alive = true;
    let got: number | null | undefined;
    handOver(heard(10), { preMs: 0, barMs: BAR }, 100, () => alive).then((x) => (got = x));
    await jest.advanceTimersByTimeAsync(1000);
    alive = false;
    await jest.advanceTimersByTimeAsync(3000);
    expect(got).toBeNull();
  });

  test("le téléphone a pris du retard et la barre est passée : tout de suite, sans attendre une mesure de plus", async () => {
    let pos = 2600;
    let got: number | null | undefined;
    handOver({ positionMs: () => pos, ended: () => false }, { preMs: 0, barMs: BAR }, 100, () => true).then((x) => (got = x));
    pos = 3060; // réveillé 60 ms après la barre
    await jest.advanceTimersByTimeAsync(300);
    expect(got).toBe(0);
  });

  test("le son en cours est fini (sans boucle) : tout de suite", async () => {
    await expect(handOver({ positionMs: () => 5, ended: () => true }, { preMs: 0, barMs: BAR }, 100, () => true)).resolves.toBe(0);
    await expect(handOver(null, { preMs: 0, barMs: BAR }, 100, () => true)).resolves.toBe(0);
  });
});

test("le moteur audio : le nouveau son part et l’ancien s’éteint au même instant, à l’échantillon près", () => {
  const log: string[] = [];
  const ctx = {
    currentTime: 10,
    destination: {},
    createBuffer: (_c: number, length: number, rate: number) => ({ duration: length / rate, copyToChannel: () => {} }),
    createGain: () => ({ gain: { setValueAtTime: (v: number, t: number) => log.push(`gain ${v} à ${t}`), linearRampToValueAtTime: (v: number, t: number) => log.push(`gain ${v} à ${t}`) }, connect: () => {} }),
    createBufferSource: () => ({ connect: () => {}, start: (t: number) => log.push(`départ à ${t}`), stop: (t: number) => log.push(`arrêt à ${t}`) }),
  };
  const make = () => prepareOnContext(ctx as never, new Float32Array(1000), true, () => {}, 100);
  const old = make()(0);
  const next = make();
  ctx.currentTime = 12;
  const p = next(500);
  old.stop(500, 250);
  expect(log).toEqual(["départ à 10", "départ à 12.5", "gain 1 à 12.5", "gain 0 à 12.75", "arrêt à 12.75"]);
  expect(p.positionMs()).toBe(0); // pas encore parti
  ctx.currentTime = 13;
  expect(p.positionMs()).toBe(500);
});
