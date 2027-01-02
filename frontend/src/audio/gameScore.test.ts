// La musique des Défis (FS-125) : un blues jazz rapide, son riff, son solo, puis le groupe seul.
jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(async () => undefined) }));
import { biquad } from "@/src/audio/dsp";
import { CHORUS_BARS, DEFIS, SECTIONS, pianoChords, pianoSolo, renderGameMusic, saxSolo } from "@/src/audio/gameScore";
import { TEMPO } from "@/src/audio/homeScore";
import { inSeconds, pieceChords } from "@/src/audio/piece";
import { pcOf } from "@/src/music/theory";

test("huit grilles de blues de 12 mesures, dont deux de saxophone et deux de piano, nettement plus rapides que la bossa des menus", () => {
  expect([CHORUS_BARS, DEFIS.steps.length]).toEqual([12, 96]);
  const bars = (notes: [number, number, number, number][]) => [notes[0][0], notes[notes.length - 1][0]];
  expect(bars(saxSolo())).toEqual([SECTIONS.sax, SECTIONS.sax + 23]);
  expect(bars(pianoSolo())).toEqual([SECTIONS.piano, SECTIONS.piano + 22]);
  expect(DEFIS.tempo).toBeGreaterThan(TEMPO * 1.5);
});

test("chaque note est dans la gamme de son accord, dans le blues de B♭, ou la ♭9 d’une dominante ; jamais ailleurs", () => {
  const chords = pieceChords(DEFIS);
  const blues = [0, 3, 5, 6, 7, 10].map((x) => pcOf(DEFIS.key + x));
  for (const [bar, beat, len, midi] of [...DEFIS.theme, ...saxSolo(), ...pianoSolo()]) {
    const c = chords[bar];
    const pc = pcOf(midi);
    const flat9 = c.quality === "7" && pcOf(pc - c.root) === 1;
    const own = c.scale.pcs.includes(pc);
    expect([bar, beat, midi, own || blues.includes(pc) || (len < 1 && flat9)]).toEqual([bar, beat, midi, true]);
  }
});

test("une seule voix : jamais deux notes du thème à la fois, toutes sur les croches", () => {
  for (const line of [DEFIS.theme, saxSolo(), pianoSolo()])
    line.forEach(([bar, beat, len], i) => {
      expect((beat * 2) % 1).toBe(0);
      const next = line[i + 1];
      if (next) expect([bar, beat, bar * 4 + beat + len <= next[0] * 4 + next[1] + 1e-6]).toEqual([bar, beat, true]);
    });
});

test("le saxophone alto reste dans sa tessiture ; la main gauche du piano joue la tierce et la septième, sous la droite", () => {
  for (const [, , , midi] of saxSolo()) expect(midi >= 49 && midi <= 80).toBe(true);
  const chords = pieceChords(DEFIS);
  const { left, right } = pianoChords();
  for (const [bar, , , midi] of left) {
    expect([chords[bar].third, chords[bar].seventh]).toContain(pcOf(midi));
    expect(midi).toBeLessThan(64);
  }
  expect(Math.min(...right.map((n) => n[3]))).toBeGreaterThanOrEqual(64);
});

test("le son ne sature pas, le thème passe de 2 à 5 dB au-dessus du groupe, et la fin laisse un silence pour repartir en place", () => {
  const { mix, rate } = renderGameMusic();
  const band = renderGameMusic(false).mix;
  expect(mix.length / rate).toBeCloseTo((96 * 4 * 60) / DEFIS.tempo, 1);
  expect(mix.reduce((m, x) => Math.max(m, Math.abs(x)), 0)).toBeLessThan(0.98);
  expect(Math.max(...mix.slice(-Math.round((60 / DEFIS.tempo) * rate)).map(Math.abs))).toBeLessThan(0.002);
  const theme = Math.round((CHORUS_BARS * 3 * 4 * 60 * rate) / DEFIS.tempo);
  const level = (x: Float32Array) => {
    const y = biquad(Float32Array.from(x), "hp", 300, 0.7, rate);
    return 10 * Math.log10(y.reduce((s, v) => s + v * v, 0) / y.length);
  };
  const over = level(mix.slice(0, theme).map((x, i) => x - band[i])) - level(band.slice(0, theme));
  expect(over).toBeGreaterThan(2);
  expect(over).toBeLessThan(5);
  // scripts/build-ambiance.sh : écrit le son, que ffmpeg met ensuite en mp3.
  const to = process.env.DEFIS_RAW;
  if (to) {
    const fs = jest.requireActual<{ writeFileSync: (path: string, data: Uint8Array | string) => void }>("fs");
    fs.writeFileSync(to, new Uint8Array(mix.buffer));
    const { left, right } = pianoChords();
    const sec = (notes: Parameters<typeof inSeconds>[1]) => inSeconds(DEFIS, notes);
    fs.writeFileSync(`${to}.json`, JSON.stringify({ rate, sax: sec(saxSolo()), piano: sec(pianoSolo()), right: sec(right), left: sec(left) })); // scripts/mix-solos.py
  }
});
