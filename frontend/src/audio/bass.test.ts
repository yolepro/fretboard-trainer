// La basse électrique enregistrée (Rock, Funk, Blues) : juste, aussi forte que la basse de synthèse, et sur le temps.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }));
jest.mock("@/src/audio/sampler", () => ({ initAudio: jest.fn() }));
import { bassSound } from "./backing";
import { PATTERNS } from "./patterns";

const RATE = 22050;
const LOW = 28; // E1, la corde de Mi à vide
const HIGH = 55; // G3
const ALL = Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i);
const rms = (s: Float32Array, sec: number) => {
  const n = Math.round(sec * RATE);
  let t = 0;
  for (let i = 0; i < n; i++) t += s[i] * s[i];
  return Math.sqrt(t / n);
};
/** L'écart à la note attendue, en cents (autocorrélation autour de sa période, ± 1 demi-ton). */
const cents = (s: Float32Array, midi: number) => {
  const f0 = 440 * Math.pow(2, (midi - 69) / 12);
  const at = Math.round(0.15 * RATE);
  const n = Math.round(0.4 * RATE);
  const ac = (lag: number) => {
    let t = 0;
    for (let i = 0; i < n; i++) t += s[at + i] * s[at + i + lag];
    return t;
  };
  const p = RATE / f0;
  let best = Math.floor(p * 0.94);
  for (let l = best; l <= Math.ceil(p * 1.06); l++) if (ac(l) > ac(best)) best = l;
  const [a, b, c] = [ac(best - 1), ac(best), ac(best + 1)];
  return 1200 * Math.log2(p / (best + (a - c) / (2 * (a - 2 * b + c))));
};

test("de E1 à G3, chaque note est juste, à 15 centièmes de demi-ton près", () => {
  ALL.forEach((m) => expect([m, Math.abs(cents(bassSound(RATE, m, "electric"), m)) < 15]).toEqual([m, true]));
});

test("de E1 à G3, chaque note est aussi forte que celle de la basse de synthèse, à 2 dB près", () => {
  ALL.forEach((m) => {
    const dB = 20 * Math.log10(rms(bassSound(RATE, m, "electric"), 0.3) / rms(bassSound(RATE, m, "classic"), 0.3));
    expect([m, Math.abs(dB) < 2]).toEqual([m, true]);
  });
});

test("la note part sur le temps : elle sonne dans les 15 premières millisecondes", () => {
  ALL.forEach((m) => {
    const s = bassSound(RATE, m, "electric");
    const top = s.reduce((t, x) => Math.max(t, Math.abs(x)), 0);
    expect([m, s.findIndex((x) => Math.abs(x) > 0.1 * top) < 0.015 * RATE]).toEqual([m, true]);
  });
});

test("Rock, Funk et Blues : basse électrique ; Jazz, Bossa, Valse et Ballade : contrebasse", () => {
  const of = (kind: string) => Object.values(PATTERNS).filter((p) => p.bassSound === kind).map((p) => p.id).sort();
  expect(of("electric")).toEqual(["blues", "funk", "rock"]);
  expect(of("upright")).toEqual(["ballade", "bossa", "jazz", "valse"]);
});
