// La musique d'ambiance (FS-121) : le thème suit les accords, et l'enregistrement livré vient bien de cette partition.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(async () => undefined) }));
import { biquad } from "@/src/audio/dsp";
import { OCTAVES_FROM, STEPS, TEMPO, THEME, homeChords, renderHomeMusic } from "@/src/audio/homeScore";
import { pcOf } from "@/src/music/theory";

test("34 mesures : chaque note du thème est dans la gamme de son accord et ne frotte ni sa fondamentale ni sa tierce", () => {
  const chords = homeChords();
  expect([chords.length, STEPS.length]).toEqual([34, 34]);
  for (const [bar, , , midi] of THEME) {
    const c = chords[bar];
    const pc = pcOf(midi);
    expect([bar, midi, c.scale.pcs.includes(pc)]).toEqual([bar, midi, true]);
    for (const tone of [c.root, c.third]) expect([bar, midi, pcOf(pc - tone)]).not.toEqual([bar, midi, 1]);
  }
});

test("une seule guitare pour le thème : jamais deux notes à la fois, et les notes longues sont des notes de l’accord ou sa neuvième, sa treizième", () => {
  const chords = homeChords();
  THEME.forEach(([bar, at, len, midi], i) => {
    const next = THEME[i + 1];
    if (next) expect([bar, at, (bar * 4 + at + len) <= next[0] * 4 + next[1] + 1e-6]).toEqual([bar, at, true]);
    if (len >= 1.9) expect([bar, [0, 2, 3, 4, 7, 9, 10, 11].includes(pcOf(midi - chords[bar].root))]).toEqual([bar, true]);
  });
  expect(THEME.filter(([bar]) => bar >= OCTAVES_FROM).length).toBeGreaterThan(20);
});

test("le son ne sature pas, et s’éteint à la fin : il peut repartir du début", () => {
  const { mix, rate } = renderHomeMusic();
  expect(mix.length / rate).toBeCloseTo((34 * 4 * 60) / TEMPO, 1);
  expect(mix.reduce((m, x) => Math.max(m, Math.abs(x)), 0)).toBeLessThan(0.98);
  expect(Math.max(...mix.slice(-200).map(Math.abs))).toBeLessThan(0.002);
  // scripts/build-ambiance.sh : écrit le son, que ffmpeg met ensuite en mp3.
  const to = process.env.AMBIANCE_RAW;
  if (to) jest.requireActual<{ writeFileSync: (path: string, data: Uint8Array) => void }>("fs").writeFileSync(to, new Uint8Array(mix.buffer));
});

test("le thème passe au-dessus du groupe, là où un téléphone s’entend (plus de 300 Hz) : de 2 à 5 dB", () => {
  const all = renderHomeMusic();
  const band = renderHomeMusic(false).mix;
  const level = (x: Float32Array) => {
    const y = biquad(Float32Array.from(x), "hp", 300, 0.7, all.rate);
    return 10 * Math.log10(y.reduce((s, v) => s + v * v, 0) / y.length);
  };
  const over = level(all.mix.map((x, i) => x - band[i])) - level(band);
  expect(over).toBeGreaterThan(2);
  expect(over).toBeLessThan(5);
});
