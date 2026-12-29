// S'exercer, Explorer (iPhone, Android) : le son est préparé par petits morceaux, l'appli répond entre deux.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }));
jest.mock("@/src/audio/sampler", () => ({ initAudio: jest.fn() }));
// L’iPhone écrit le son dans un fichier : on compare ce qui y est écrit.
const mockFiles = new Map<string, Uint8Array>();
jest.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  File: class {
    uri: string;
    constructor(_dir: unknown, name: string) { this.uri = name; }
    create() {}
    write(b: Uint8Array) { mockFiles.set(this.uri, b.slice()); }
    delete() { mockFiles.delete(this.uri); }
  },
}));
import * as P from "@/src/audio/pcm";
import { prerender, renderAhead, renderSequence, type RenderSpec } from "./render";
import { runInSlices, sharedJobs, type Work } from "./slices";

const spec = (o: Partial<RenderSpec> = {}): RenderSpec => ({ midis: [38, 45, 52, 60, 67, 75, 80], noteMs: 300, beatMs: 600, beats: 2, firstBeat: 2, loop: false, volume: 0.8, metronome: null, ...o });
beforeAll(() => {
  if (!Object.keys(P.NOTES).length) Object.assign(P.NOTES, jest.requireActual("@/src/audio/pcm.native").NOTES);
});

test("par morceaux ou d’un bloc, le son est le même, à l’échantillon près", async () => {
  for (const o of [{}, { loop: true }, { loop: true, metronome: { barPulses: 3, volume: 0.5 } }]) {
    const whole = renderSequence(spec({ ...o, volume: 0.7 }))!;
    const cut = (await renderAhead(spec({ ...o, volume: 0.7 }), true).result)!;
    const same = (a: string, b: string) => {
      const [x, y] = [mockFiles.get(a)!, mockFiles.get(b)!];
      return x.length === y.length && x.every((v, i) => v === y[i]);
    };
    expect(mockFiles.get(whole.uri)!.length).toBeGreaterThan(100000);
    expect(same(cut.uri, whole.uri)).toBe(true);
    expect(!!cut.body).toBe(!!whole.body);
    if (cut.body) expect(same(cut.body.uri, whole.body!.uri)).toBe(true);
  }
});

test("pendant la préparation d’un long exercice, l’appli reprend la main sans arrêt : jamais plus de 60 ms d’affilée", async () => {
  let last = Date.now();
  let longest = 0;
  let turns = 0;
  const beat = setInterval(() => {
    const now = Date.now();
    longest = Math.max(longest, now - last);
    last = now;
    turns++;
  }, 1);
  const long = spec({ midis: Array.from({ length: 800 }, (_, i) => 45 + (i % 28)), noteMs: 375, beatMs: 750, loop: true });
  const r = await renderAhead(long).result;
  clearInterval(beat);
  expect(r).not.toBeNull();
  expect(turns).toBeGreaterThan(5);
  expect(longest).toBeLessThan(60);
}, 30000);

test("un long exercice en boucle (75 s) n’est préparé qu’une fois par tour, pas deux ; un court garde ses 30 s", () => {
  const long = renderSequence(spec({ midis: Array.from({ length: 200 }, (_, i) => 45 + (i % 28)), noteMs: 375, beatMs: 750, loop: true }))!;
  expect(long.durationMs).toBe(long.countInMs + long.cycleMs);
  expect(long.loopBackMs).toBe(long.countInMs); // la boucle de secours repart de la première note
  const short = renderSequence(spec({ loop: true }))!;
  expect(short.durationMs - short.countInMs).toBeGreaterThanOrEqual(30000);
  expect(short.loopBackMs).toBe(short.countInMs + short.cycleMs);
});

test("un réglage changé en route : la préparation devenue inutile s’arrête", async () => {
  let steps = 0;
  function* work(): Work<string> {
    for (let i = 0; i < 1000; i++) {
      steps++;
      const t = Date.now();
      while (Date.now() - t < 1);
      yield;
    }
    return "fini";
  }
  const job = sharedJobs<string>(5);
  const kept: string[] = [];
  const a = job("a", work, (v) => kept.push(v));
  await new Promise((r) => setTimeout(r, 30));
  a.drop();
  expect(await a.result).toBeNull();
  expect(steps).toBeLessThan(200);
  expect(kept).toEqual([]);
});

test("Jouer pendant la préparation : on continue le travail commencé, on ne le refait pas", async () => {
  let started = 0;
  function* work(): Work<string> {
    started++;
    for (let i = 0; i < 20; i++) yield;
    return "son";
  }
  const job = sharedJobs<string>(0);
  const ahead = job("a", work, () => undefined);
  const play = job("a", work, () => undefined);
  ahead.drop(); // l’écran n’attend plus, la lecture si
  expect(await play.result).toBe("son");
  expect(started).toBe(1);
});

test("un travail en erreur ne bloque rien : pas de son préparé, la lecture directe prend le relais", async () => {
  function* bad(): Work<string> {
    yield;
    throw new Error("illisible");
  }
  expect(await sharedJobs<string>()("x", bad, () => undefined).result).toBeNull();
  expect(await runInSlices(bad(), () => false)).toBeNull();
  prerender(spec({ volume: 0.1 }))(); // demandé puis abandonné : rien ne part
});
