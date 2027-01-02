// FS-97 : la boucle sans couture — le son confié au moteur audio (le navigateur, ou react-native-audio-api sur
// téléphone), qui boucle à l'échantillon près, le décompte joué une fois avant.
import { prepareOnContext } from "@/src/audio/contextPlayback";

const RATE = 100;
/**
 * Un faux moteur qui joue vraiment, échantillon par échantillon. `skips` : comme react-native-audio-api 1.0.2, un son
 * en boucle qui commence avant le début de sa boucle saute aussitôt dedans (un navigateur, lui, joue ce qui précède).
 */
function engine(skips: boolean) {
  type Src = { buffer: { data: Float32Array }; loop: boolean; loopStart: number; loopEnd: number; onended?: () => void; at: number; pos: number; until: number; over: boolean };
  const sources: Src[] = [];
  let frame = 1000;
  const ctx = {
    get currentTime() { return frame / RATE; },
    destination: {},
    createBuffer: (_ch: number, length: number, rate: number) => {
      const data = new Float32Array(length);
      // Le moteur natif copie toute la mémoire du tableau, même si on ne lui en donne qu'une partie.
      return { duration: length / rate, data, copyToChannel: (s: Float32Array) => data.set(new Float32Array(s.buffer).subarray(0, length)) };
    },
    createBufferSource: () => {
      const s = { loop: false, loopStart: 0, loopEnd: 0, at: Infinity, pos: 0, until: Infinity, over: false, connect: () => {} } as unknown as Src & { start: (t: number) => void; stop: (t?: number) => void };
      s.start = (t) => void (s.at = Math.round(t * RATE));
      s.stop = (t = 0) => void (s.until = Math.round(t * RATE));
      sources.push(s);
      return s;
    },
  };
  const play = (samples: number) => {
    const out: number[] = [];
    for (let k = 0; k < samples; k++, frame++) {
      let x = 0;
      for (const s of sources) {
        if (s.over || frame < s.at) continue;
        const size = s.buffer.data.length;
        const from = s.loop && s.loopStart < s.loopEnd ? Math.round(s.loopStart * RATE) : 0;
        const to = s.loop && s.loopEnd > s.loopStart ? Math.round(s.loopEnd * RATE) : size;
        if (skips && s.loop && s.pos < from) s.pos += to - from;
        if (s.pos >= to && s.loop) s.pos -= to - from;
        if (s.pos >= to || frame >= s.until) {
          s.over = true;
          s.onended?.();
          continue;
        }
        x += s.buffer.data[s.pos++];
      }
      out.push(x);
    }
    return out;
  };
  return { ctx: ctx as never, play };
}
/** 2 s de décompte (1, 2, 3…), puis 3 s de musique (1000, 1001…). */
const INTRO = Array.from({ length: 200 }, (_, i) => i + 1);
const MUSIC = Array.from({ length: 300 }, (_, i) => 1000 + i);
const MIX = Float32Array.from([...INTRO, ...MUSIC]);

describe.each([["le navigateur", false], ["le moteur des téléphones", true]] as const)("La lecture par %s", (_name, skips) => {
  test("le décompte s’entend en entier, une seule fois, puis la grille boucle sans un échantillon de trop ni de moins", () => {
    const { ctx, play } = engine(skips);
    const p = prepareOnContext(ctx, MIX, true, () => {}, RATE, 2000)(100);
    expect(play(10 + 200 + 900)).toEqual([...Array(10).fill(0), ...INTRO, ...MUSIC, ...MUSIC, ...MUSIC]);
    expect(p.ended()).toBe(false);
  });

  test("après des changements, une pause et une reprise : le décompte s’entend à chaque fois", () => {
    const { ctx, play } = engine(skips);
    for (const heard of [250, 80, 700, 199, 200]) {
      const p = prepareOnContext(ctx, MIX, true, () => {}, RATE, 2000)(0);
      expect(play(heard)).toEqual([...INTRO, ...MUSIC, ...MUSIC].slice(0, heard));
      p.stop();
      expect(play(600)).toEqual(Array(600).fill(0)); // arrêté pendant le décompte aussi : la grille ne part pas toute seule
    }
  });

  test("la position : le décompte compté une fois, puis le temps dans la boucle", () => {
    const { ctx, play } = engine(skips);
    const p = prepareOnContext(ctx, MIX, true, () => {}, RATE, 2000)(0);
    play(150);
    expect(p.positionMs()).toBeCloseTo(1500);
    play(450);
    expect(p.positionMs()).toBeCloseTo(3000); // 2 s + (6 − 2) mod 3
  });

  test("en boucle sans décompte : la grille, tout de suite", () => {
    const { ctx, play } = engine(skips);
    prepareOnContext(ctx, Float32Array.from(MUSIC), true, () => {}, RATE)(0);
    expect(play(700)).toEqual([...MUSIC, ...MUSIC, ...MUSIC].slice(0, 700));
  });

  test("sans boucle : tout est joué, la position s’arrête à la fin, la fin est signalée une fois", () => {
    const { ctx, play } = engine(skips);
    const onEnd = jest.fn();
    const p = prepareOnContext(ctx, MIX, false, onEnd, RATE, 2000)(0);
    expect(play(600)).toEqual([...INTRO, ...MUSIC, ...Array(100).fill(0)]);
    expect(p.positionMs()).toBe(5000);
    expect(p.ended()).toBe(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  test("arrêté à la main : pas de « fin »", () => {
    const { ctx, play } = engine(skips);
    const onEnd = jest.fn();
    const p = prepareOnContext(ctx, MIX, false, onEnd, RATE)(0);
    play(50);
    p.stop();
    play(50);
    expect(onEnd).not.toHaveBeenCalled();
    expect(p.ended()).toBe(true);
  });
});
