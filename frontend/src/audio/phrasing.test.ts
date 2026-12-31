// Improviser, rythmique Jazz : la guitare « Phrasé » — ses accords (jouables, qui bougent) et ses phrases.
import { APPROACH_BEATS, bossaStrokes, phraseStrokes, phraseVoicings, type Stroke } from "@/src/audio/phrasing";
import { improChords } from "@/src/music/impro";
import { barsOf, improFamilyGroups, improProgById } from "@/src/music/improProgs";
import { TUNING, pcOf } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const ALL = (["cadence", "tonal", "modal", "grid"] as const).flatMap((f) => improFamilyGroups(f).flatMap((g) => g.items));
/** Une façon de tenir l'accord sur le manche : au plus 4 notes sur 4 cordes voisines ou presque, 4 cases, 4 doigts. */
const playable = (v: number[]) => {
  const strings = [...TUNING].sort((a, b) => a - b); // Mi grave → Mi aigu
  const place = (i: number, s: number, frets: number[]): boolean => {
    if (i === v.length) return Math.max(...frets) - Math.min(...frets) <= 3;
    for (let k = s; k < 6; k++) if (v[i] >= strings[k] && v[i] <= strings[k] + 15 && place(i + 1, k + 1, [...frets, v[i] - strings[k]])) return true;
    return false;
  };
  return place(0, 0, []);
};
const line = (per: Stroke[][], beats: number[]) => {
  let t = 0;
  return per.flatMap((strokes, i) => {
    const out = strokes.map((s) => ({ ...s, at: t + s.at, chord: i }));
    t += beats[i];
    return out;
  });
};

describe("Les accords de la guitare", () => {
  test("Dm7 G7 C∆7 : la tierce et la septième y sont toujours, au moins quatre sons, plusieurs positions pour choisir", () => {
    for (const c of improChords(improProgById("251"), 0)) {
      const vs = phraseVoicings(c);
      expect(vs.length).toBeGreaterThan(5);
      vs.forEach(({ notes }) => {
        const pcs = notes.map((m) => pcOf(m));
        expect(notes.length).toBeGreaterThanOrEqual(4);
        expect(pcs).toContain(c.third);
        expect(pcs).toContain(c.seventh);
      });
    }
  });

  test("toutes les progressions × 12 tonalités : chaque accord est jouable, dans la gamme montrée à l’écran, sans ♭9 frottée", () => {
    const seen = new Set<string>();
    for (const p of ALL)
      for (const key of KEYS)
        for (const c of improChords(p, key)) {
          const id = `${c.root} ${c.quality} ${c.scale.pcs}`;
          if (seen.has(id)) continue;
          seen.add(id);
          const vs = phraseVoicings(c);
          expect([id, vs.length > 0]).toEqual([id, true]);
          vs.forEach(({ notes }) => {
            const allowed = [c.root, c.third, c.fifth, c.seventh, ...c.scale.pcs];
            expect([id, notes, notes.every((m) => allowed.includes(pcOf(m)))]).toEqual([id, notes, true]);
            expect([id, notes, playable(notes)]).toEqual([id, notes, true]);
            for (let a = 0; a < notes.length; a++) for (let b = a + 1; b < notes.length; b++) expect((notes[b] - notes[a]) % 12 === 1 && notes[b] - notes[a] > 1).toBe(false);
          });
        }
  });
});

describe("Les phrases", () => {
  test("Autumn Leaves ou un II V I : chaque accord est joué au moins une fois, sans que deux coups se chevauchent", () => {
    for (const p of ALL)
      for (const key of [0, 5, 10])
        for (const bars of [1, 2, 4]) {
          const chords = improChords(p, key);
          const beats = barsOf(p).map((l) => l * bars * 4);
          const per = phraseStrokes(chords, beats);
          const total = beats.reduce((a, b) => a + b, 0);
          expect(per.map((s) => s.length > 0)).toEqual(beats.map(() => true));
          const all = line(per, beats);
          all.forEach((s, i) => {
            expect(s.at).toBeGreaterThanOrEqual(0);
            expect(s.len).toBeGreaterThan(0);
            expect(s.at + s.len).toBeLessThanOrEqual((all[i + 1]?.at ?? total) + 1e-6);
          });
        }
  });

  test("l’accord suivant est souvent joué juste avant sa mesure, sur le « et » du 4", () => {
    const chords = improChords(improProgById("251"), 0);
    const loop = Array.from({ length: 8 }, () => chords).flat();
    const per = phraseStrokes(loop, loop.map(() => 4));
    const early = per.filter((s) => s[0].at < 0);
    expect(early.length).toBeGreaterThan(per.length / 3);
    early.forEach((s) => expect(s[0].at).toBeCloseTo(-1 / 3));
  });

  test("jamais deux fois la même phrase de deux mesures à la suite, et l’accord change presque à chaque coup", () => {
    const chords = improChords(improProgById("251"), 0);
    const loop = Array.from({ length: 12 }, () => chords).flat();
    const all = line(phraseStrokes(loop, loop.map(() => 4)), loop.map(() => 4));
    const phrase = (k: number) => all.filter((s) => Math.floor((s.at + 0.01) / 8) === k).map((s) => Math.round((s.at - k * 8) * 10)).join();
    for (let k = 0; k + 1 < loop.length / 2; k++) expect(phrase(k)).not.toBe(phrase(k + 1));
    const loud = all.filter((s) => s.touch !== "ghost");
    const same = loud.filter((s, i) => i && s.notes.join() === loud[i - 1].notes.join()).length;
    expect(same / loud.length).toBeLessThan(0.1);
  });

  test("une approche : tout l’accord un demi-ton au-dessus ou au-dessous du suivant, juste avant lui", () => {
    const chords = improChords(improProgById("251"), 0);
    const loop = Array.from({ length: 12 }, () => chords).flat();
    const all = line(phraseStrokes(loop, loop.map(() => 4)), loop.map(() => 4));
    const near = all.map((s, i) => [s, all[i + 1]] as const).filter(([s]) => s.touch === "approach");
    expect(near.length).toBeGreaterThan(2);
    near.forEach(([s, next]) => {
      const d = next.notes.map((m, i) => m - s.notes[i]);
      expect(Math.abs(d[0])).toBe(1);
      expect(new Set(d).size).toBe(1);
      expect(next.at - s.at).toBeLessThanOrEqual(APPROACH_BEATS + 1e-6);
    });
  });

  test("la même progression sonne pareil à chaque écoute", () => {
    const chords = improChords(improProgById("251"), 3);
    expect(phraseStrokes(chords, chords.map(() => 4))).toEqual(phraseStrokes(chords, chords.map(() => 4)));
  });
});

describe("La guitare de la bossa", () => {
  const chords = improChords(improProgById("251"), 5);
  const loop = Array.from({ length: 12 }, () => chords).flat();
  const all = line(bossaStrokes(loop, loop.map(() => 4)), loop.map(() => 4));

  test("toutes les progressions : chaque accord est joué, en croches droites, sans que deux coups se chevauchent", () => {
    for (const p of ALL)
      for (const key of [0, 5, 10])
        for (const bars of [1, 2, 4]) {
          const cs = improChords(p, key);
          const beats = barsOf(p).map((l) => l * bars * 4);
          const per = bossaStrokes(cs, beats);
          expect(per.map((s) => s.some((x) => x.touch !== "ghost"))).toEqual(beats.map(() => true));
          const l = line(per, beats);
          const total = beats.reduce((a, b) => a + b, 0);
          l.forEach((s, i) => {
            expect(s.at).toBeGreaterThanOrEqual(0);
            expect((s.at * 2) % 1).toBeCloseTo(0);
            expect(s.notes).toHaveLength(4);
            expect(s.at + s.len).toBeLessThanOrEqual((l[i + 1]?.at ?? total) + 1e-6);
          });
        }
  });

  test("quatre notes, une par doigt : pouce, index, majeur, annulaire", () => {
    all.forEach((s) => expect(s.notes).toHaveLength(4));
  });

  test("la main ne bouge pas pendant un accord d’une mesure : la même position, seul le rythme change", () => {
    loop.forEach((_, i) => expect(new Set(all.filter((s) => s.chord === i).map((s) => s.notes.join())).size).toBe(1));
  });

  test("des coups étouffés entre les accords, plus faibles, et l’accord suivant souvent joué une croche avant", () => {
    const taps = all.filter((s) => s.touch === "ghost");
    expect(taps.length).toBeGreaterThan(all.length * 0.12);
    expect(taps.length).toBeLessThan(all.length * 0.45);
    expect(Math.max(...taps.map((s) => s.gain))).toBeLessThan(0.6);
    expect(all.filter((s) => s.touch !== "ghost" && s.at % 4 === 3.5).length).toBeGreaterThan(loop.length / 4);
  });

  test("jamais deux fois la même phrase de deux mesures à la suite", () => {
    const phrase = (k: number) => all.filter((s) => Math.floor(s.at / 8) === k).map((s) => `${s.at - k * 8}${s.touch}`).join();
    for (let k = 0; k + 1 < loop.length / 2; k++) expect(phrase(k)).not.toBe(phrase(k + 1));
  });
});
