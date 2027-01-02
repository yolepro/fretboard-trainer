// Le groupe jazz enregistré : contrebasse et guitare justes, sur le temps, et des accords étouffés d'un seul geste.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }));
jest.mock("@/src/audio/sampler", () => ({ initAudio: jest.fn() }));
import { kitHit, pluck, softPeaks, strum, type PluckedBy } from "@/src/audio/band";
import * as B from "@/src/audio/bandPcm";
import { renderSwing, skipAt } from "@/src/audio/backing";
import { decodePcm } from "@/src/audio/pcmCodec";
import { biquad } from "@/src/audio/dsp";
import { CLUB, PATTERNS, barOf, bossaDrums, clubBar, hitsOf } from "@/src/audio/patterns";

const RATE = 44100;
const rms = (s: Float32Array, from: number, sec: number) => {
  const a = Math.round(from * RATE);
  const n = Math.round(sec * RATE);
  let t = 0;
  for (let i = a; i < a + n; i++) t += s[i] * s[i];
  return Math.sqrt(t / n);
};
const note = (who: PluckedBy, midi: number, firm: boolean, take: number, sec = 1) => {
  const mix = new Float32Array(RATE * 2);
  pluck(mix, RATE, who, midi, { at: 0, end: Math.round(sec * RATE), tau: 0.02, gain: 1, firm, take });
  return mix;
};
/** L'écart à la note attendue, en cents (autocorrélation autour de sa période). */
const cents = (s: Float32Array, midi: number) => {
  const p = RATE / (440 * Math.pow(2, (midi - 69) / 12));
  const at = Math.round(0.15 * RATE);
  const n = Math.round(0.5 * RATE);
  const ac = (lag: number) => {
    let t = 0;
    for (let i = 0; i < n; i++) t += s[at + i] * s[at + i + lag];
    return t;
  };
  const many = Math.max(1, Math.floor(400 / p)); // plusieurs périodes : plus précis dans l'aigu
  let best = Math.floor(p * many * 0.975);
  for (let l = best; l <= Math.ceil(p * many * 1.025); l++) if (ac(l) > ac(best)) best = l;
  const [a, b, c] = [ac(best - 1), ac(best), ac(best + 1)];
  return 1200 * Math.log2((p * many) / (best + (a - c) / (2 * (a - 2 * b + c))));
};
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test("la contrebasse de E1 à G3 et les guitares de E2 à C5 : justes à 20 centièmes de demi-ton près, douces ou fermes", () => {
  for (const [who, notes] of [["bass", range(28, 55)], ["guitar", range(40, 72)], ["nylon", range(40, 72)]] as const)
    for (const m of notes)
      for (const firm of [true, false]) {
        const off = Math.abs(cents(note(who, m, firm, firm ? 0 : 1), m));
        expect([who, m, firm, off < 20 || off]).toEqual([who, m, firm, true]);
      }
});

test("chaque note sonne dans les 20 premières millisecondes : elle tombe sur le temps", () => {
  for (const [who, notes] of [["bass", range(28, 55)], ["guitar", range(40, 72)], ["nylon", range(40, 72)]] as const)
    for (const m of notes) {
      const s = note(who, m, true, 0);
      const top = s.reduce((t, x) => Math.max(t, Math.abs(x)), 0);
      expect([who, m, s.findIndex((x) => Math.abs(x) > 0.15 * top) < 0.02 * RATE]).toEqual([who, m, true]);
    }
});

test("un accord est étouffé avant le suivant : il n’en reste presque rien quand l’autre est joué, sans coupure sèche", () => {
  const mix = new Float32Array(RATE * 2);
  const next = Math.round(0.8 * RATE);
  strum(mix, RATE, { at: 0, nextAt: next, lenMs: 5000, notes: [48, 55, 59, 64], gain: 1, touch: "held" }, () => 0.5, () => 0);
  const ringing = rms(mix, 0.7, 0.05);
  expect(rms(mix, 0.81, 0.04)).toBeLessThan(ringing * 0.2);
  let jump = 0;
  for (let i = Math.round(0.75 * RATE); i < next + 2000; i++) jump = Math.max(jump, Math.abs(mix[i] - mix[i - 1]));
  expect(jump).toBeLessThan(ringing); // pas de clic
});

test("la batterie jazz : tous les sons de la ligne existent, et la ride tient plus d’une seconde", () => {
  for (const lane of Object.values(CLUB)) for (const l of ["x", "o", "g"] as const) for (const take of [0, 1, 2, 3]) {
    const mix = new Float32Array(RATE * 2);
    kitHit(mix, RATE, lane!.sound(l), take, 0, 1);
    expect(rms(mix, 0, 0.1)).toBeGreaterThan(0.0005);
  }
  const ride = new Float32Array(RATE * 2);
  kitHit(ride, RATE, "ride", 0, 0, 1);
  expect(rms(ride, 1, 0.2)).toBeGreaterThan(0);
});

test("la batterie change de mesure en mesure, mais garde la ride sur les 4 temps et le charley sur 2 et 4", () => {
  const bars = range(0, 31).map(clubBar);
  expect(new Set(bars.map((b) => `${b.ride}${b.comp}`)).size).toBeGreaterThan(8);
  bars.forEach((b, k) => {
    for (const lane of Object.values(b)) expect(lane).toMatch(/^[xog.]{12}$/);
    expect(hitsOf(PATTERNS.jazz, b.ride, 120).map((h) => h.beat)).toEqual(expect.arrayContaining([0, 1, 2, 3]));
    expect(hitsOf(PATTERNS.jazz, b.hatFoot, 120).map((h) => h.beat)).toEqual([1, 3]);
    expect(barOf(PATTERNS.jazz, k, 64)).toEqual(b); // la même à chaque écoute
  });
});

test("la walking bass relance environ une mesure sur deux, vers le 2 ou le 4", () => {
  const at = range(0, 199).map((k) => skipAt(PATTERNS.jazz, k));
  expect(at.filter(Boolean).length / 200).toBeCloseTo(0.45, 0);
  expect(new Set(at)).toEqual(new Set([0, 1, 3]));
});

test("tout le groupe : rien au-dessus du maximum, et la guitare est dans le mixage même sur le web", () => {
  const chords = [[2, [3, 7, 10]], [7, [4, 7, 10]], [0, [4, 7, 11]], [9, [4, 7, 10]]].map(([root, tones]) => ({
    root: root as number, tones: tones as number[], beats: 4, comp: [48, 53, 60], hits: [[0, 0.5], [1 + 2 / 3, 2]] as [number, number][],
  }));
  for (const style of ["jazz", "valse", "bossa", "ballade"] as const) {
    const r = renderSwing({ style, chords, tempo: 160, metronome: true, volume: 1 });
    const top = r.mix.reduce((t, x) => Math.max(t, Math.abs(x)), 0);
    expect([style, top <= 1, top > 0.2]).toEqual([style, true, true]);
    if (style === "jazz" || style === "valse") expect([r.guitarMixed, r.live]).toEqual([true, []]);
  }
});

test("softPeaks : le son normal n’est pas touché, les pointes sont arrondies", () => {
  const s = Float32Array.from([0.5, -0.7, 1.4, -3]);
  softPeaks(s);
  expect(s[0]).toBe(0.5);
  expect(s[1]).toBeCloseTo(-0.7);
  expect(s[2]).toBeLessThanOrEqual(1);
  expect(s[3]).toBeGreaterThanOrEqual(-1);
});

test("bossa : la clave au cross-stick (3 coups puis 2) ne change jamais, la grosse caisse suit la basse", () => {
  const at = (cells?: string) => hitsOf(PATTERNS.bossa, cells, 140).map((h) => h.beat);
  range(0, 31).forEach((k) => {
    const b = bossaDrums(k);
    expect(at(b.xstick)).toEqual(k % 2 ? [1, 2.5] : [0, 1.5, 3]);
    expect(at(b.kickFeather)).toEqual(at(b.bass));
    expect(at(b.bass)).toEqual([0, 1.5, 2, 3.5]);
    expect(at(b.hat)).toEqual(expect.arrayContaining([0, 1, 2, 3]));
  });
});

test("les guitares jazz et bossa sont claires : nettement moins de grave, plus de médium, et pas plus fortes qu’à l’enregistrement", () => {
  // Mesuré sur les enregistrements avant le réglage (1.183.0) : médium face au grave, en dB, et niveau moyen.
  const BEFORE = { GUITAR: { balance: -2.8, level: 0.0319 }, NYLON: { balance: -4.8, level: 0.0226 } };
  const power = (x: Float32Array) => x.reduce((s, v) => s + v * v, 0);
  const between = (x: Float32Array, from: number, to: number) => power(biquad(biquad(Float32Array.from(x), "hp", from, 0.7, B.STRING_RATE), "lp", to, 0.7, B.STRING_RATE));
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  for (const kind of ["GUITAR", "NYLON"] as const) {
    const sounds = Object.values(B[kind]).map(([peak, data]) => Float32Array.from(decodePcm(data), (v) => (v * peak) / 32000));
    // Le médium (700 Hz à 3,5 kHz) face au grave (sous 200 Hz) : au moins 4 dB de plus qu'à l'enregistrement.
    expect(mean(sounds.map((x) => 10 * Math.log10(between(x, 700, 3500) / between(x, 20, 200))))).toBeGreaterThan(BEFORE[kind].balance + 4);
    const level = mean(sounds.map((x) => Math.sqrt(power(x) / x.length)));
    expect(level / BEFORE[kind].level).toBeCloseTo(0.9, 1);
  }
});
