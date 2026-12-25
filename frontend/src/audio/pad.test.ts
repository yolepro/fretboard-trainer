// Expo Go (FS-103) : la rythmique en boucle ne doit jamais se taire. Ici, de faux lecteurs qui se comportent comme ceux
// de l'iPhone : arrivé à la fin, un lecteur se tait et y reste tant qu'on ne l'a pas remis au début.
type Fake = { uri: string; durS: number; at: number | null; pos: number; removed: boolean; isLoaded: boolean; volume: number; currentTime: number; playing: boolean };
const mockPlayers: Fake[] = [];
let mockFailFrom = Infinity; // à partir de ce lecteur, plus aucun ne se charge
const mockDur = { s: 0 };

jest.mock("expo-audio", () => ({
  setAudioModeAsync: () => Promise.resolve(),
  createAudioPlayer: () => {
    if (mockPlayers.length >= mockFailFrom) throw new Error("illisible");
    const p = {
      durS: mockDur.s,
      at: null as number | null,
      pos: 0,
      removed: false,
      isLoaded: true,
      volume: 1,
      get currentTime() {
        return p.at === null ? p.pos : Math.min(p.durS, p.pos + (Date.now() - p.at) / 1000);
      },
      get playing() {
        return p.at !== null && !p.removed && p.currentTime < p.durS;
      },
      play() {
        p.pos = p.currentTime;
        p.at = Date.now();
      },
      pause() {
        p.pos = p.currentTime;
        p.at = null;
      },
      seekTo(s: number) {
        p.pos = s;
        if (p.at !== null) p.at = Date.now();
        return Promise.resolve();
      },
      remove() {
        p.pause();
        p.removed = true;
      },
    };
    mockPlayers.push(p as unknown as Fake);
    return p;
  },
}));
jest.mock("@/src/audio/sampler", () => ({ initAudio: () => {} }));
jest.mock("@/src/audio/nativeAudio", () => ({ nativeAudioContext: () => null }));
jest.mock("@/src/audio/render", () => ({
  renderedPlayback: true,
  wavUri: (mix: Float32Array, rate: number) => {
    mockDur.s = mix.length / rate;
    return { uri: "x", remove: () => {} };
  },
}));

import { playPads } from "@/src/audio/pad";

const RATE = 100;
const PASS_S = 24; // 8 mesures à 80, « Un mode, un accord »
const sound = (seconds: number) => new Float32Array(seconds * RATE);

/** Écoute `seconds` secondes : les plus longs silences, en ms. */
async function listen(seconds: number) {
  let silence = 0;
  let longest = 0;
  for (let t = 0; t < seconds * 1000; t += 20) {
    await jest.advanceTimersByTimeAsync(20);
    silence = mockPlayers.some((p) => p.playing) ? 0 : silence + 20;
    longest = Math.max(longest, silence);
  }
  return longest;
}

describe("Expo Go : la boucle tient dans la durée", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPlayers.length = 0;
    mockFailFrom = Infinity;
  });
  afterEach(() => jest.useRealTimers());

  test.each([
    ["sans décompte (après un changement de mode, ou une reprise)", 0],
    ["avec un décompte d’une mesure", 3],
  ])("%s : 10 minutes sans un blanc", async (_nom, intro) => {
    const onEnd = jest.fn();
    const p = (await playPads(sound(intro + PASS_S), true, onEnd, RATE, intro * 1000))!;
    expect(await listen(600)).toBeLessThanOrEqual(60);
    expect(onEnd).not.toHaveBeenCalled();
    expect(mockPlayers.filter((x) => x.playing).length).toBe(1); // jamais deux à la fois
    p.stop();
    expect(mockPlayers.some((x) => x.playing)).toBe(false);
  });

  test("un tour court (2 mesures à 240) tient aussi", async () => {
    const p = (await playPads(sound(2), true, () => {}, RATE, 0))!;
    expect(await listen(120)).toBeLessThanOrEqual(60);
    p.stop();
  });

  test.each([
    ["sans décompte, le second lecteur ne se charge pas", 0, 1],
    ["avec décompte, un seul lecteur de boucle se charge", 3, 2],
  ])("%s : la fin est signalée, l’appli relance au lieu de se taire", async (_nom, intro, loaded) => {
    mockFailFrom = loaded;
    const onEnd = jest.fn();
    await playPads(sound(intro + PASS_S), true, onEnd, RATE, intro * 1000);
    await listen(intro + PASS_S * 3);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
