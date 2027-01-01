// Accueil : la musique d'ambiance (FS-119). Des notes de l'accord dans la mélodie, et une boucle sans couture ni saturation.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(async () => undefined) }));
jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
import { MELODY, STEPS, TEMPO, homeChords, melodyMidi, renderHomeMusic } from "@/src/audio/homeMusic";
import { pcOf } from "@/src/music/theory";

test("seize mesures, un accord par mesure, et chaque note de la mélodie est dans la gamme de son accord, sans frotter", () => {
  const chords = homeChords();
  expect(chords).toHaveLength(16);
  expect(STEPS).toHaveLength(16);
  for (const [bar, at, len, up] of MELODY) {
    const c = chords[bar];
    const pc = pcOf(melodyMidi(up));
    expect([bar, up, c.scale.pcs.includes(pc)]).toEqual([bar, up, true]);
    for (const tone of [c.root, c.third]) expect([bar, up, pcOf(pc - tone)]).not.toEqual([bar, up, 1]);
    expect(at + len).toBeLessThanOrEqual(4);
  }
});

test("la boucle dure exactement 16 mesures, ne sature pas, reste discrète et s’enchaîne sans clic", () => {
  const { mix, rate } = renderHomeMusic(0.8);
  expect(mix.length / rate).toBeCloseTo((16 * 4 * 60) / TEMPO, 2);
  let peak = 0;
  let sum = 0;
  for (const x of mix) {
    peak = Math.max(peak, Math.abs(x));
    sum += x * x;
  }
  expect(peak).toBeLessThan(0.95);
  const db = 20 * Math.log10(Math.sqrt(sum / mix.length));
  expect(db).toBeLessThan(-18);
  expect(db).toBeGreaterThan(-32);
  expect(Math.abs(mix[0] - mix[mix.length - 1])).toBeLessThan(0.08);
});
