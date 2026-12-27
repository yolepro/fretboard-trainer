import { alongStrings, acrossStrings, intervalSets, intervalSpelling, pairAt, startFrets } from "./intervals";
import { noteName, buildScoreModel } from "./score";
import { SCALES, TUNING } from "./theory";

const SEMIS = Array.from({ length: 12 }, (_, i) => i + 1);
const at = (pairs: ReturnType<typeof acrossStrings>) => pairs.map((p) => p.map((n) => [n.loc!.string, n.loc!.fret]));
const cases = (pairs: ReturnType<typeof alongStrings>) => pairs.map((p) => p.map((n) => n.loc!.fret));

describe("Un intervalle, sans gamme ni tonalité (FS-11)", () => {
  test("quarte juste en case 5, de corde en corde : même case, sauf de Sol à Si où la note du haut est une case plus loin", () => {
    expect(at(acrossStrings(5, 5)).slice(0, 5)).toEqual([
      [[5, 5], [4, 5]], [[4, 5], [3, 5]], [[3, 5], [2, 5]], [[2, 5], [1, 6]], [[1, 5], [0, 5]],
    ]);
  });

  test("octave en case 5 : la forme du guitariste, deux cordes plus haut, 2 cases plus loin puis 3 quand la corde de Si s’en mêle", () => {
    expect(at(acrossStrings(12, 5)).slice(0, 4)).toEqual([[[5, 5], [3, 7]], [[4, 5], [2, 7]], [[3, 5], [1, 8]], [[2, 5], [0, 8]]]);
  });

  test("sixte majeure sur Sol et Mi aigu : même case, une case plus loin à chaque fois, puis le retour en miroir", () => {
    const pairs = cases(alongStrings(9, [2, 0], 22, false));
    expect(pairs.slice(0, 3)).toEqual([[1, 1], [2, 2], [3, 3]]);
    expect(pairs[11]).toEqual([12, 12]);
    expect(pairs).toHaveLength(24);
    expect(pairs.slice(12)).toEqual([...pairs.slice(0, 12)].reverse());
  });

  test("les 12 intervalles : de la seconde à la quinte sur deux cordes voisines, de la sixte à l’octave en sautant une corde", () => {
    for (const semi of SEMIS) {
      const sets = intervalSets(semi).map((s) => s.strings);
      expect(sets).toEqual(semi <= 7 ? [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]] : [[5, 3], [4, 2], [3, 1], [2, 0]]);
    }
  });

  test("12 intervalles × cordes × 20 à 24 cases : toujours le bon écart, 4 cases au plus sous la main, jamais de corde à vide ni hors du manche", () => {
    for (const semi of SEMIS)
      for (const n of [20, 22, 24]) {
        const frets = startFrets(semi, n);
        expect(frets.length).toBeGreaterThan(10);
        const runs = [
          ...frets.map((f) => acrossStrings(semi, f)),
          ...intervalSets(semi).flatMap((s) => [alongStrings(semi, s.strings, n, false), alongStrings(semi, s.strings, n, true)]),
        ];
        for (const pairs of runs) {
          expect(pairs.length).toBeGreaterThan(0);
          for (const [a, b] of pairs) {
            expect(Math.abs(a.midi - b.midi)).toBe(semi);
            expect(Math.abs(a.loc!.fret - b.loc!.fret)).toBeLessThanOrEqual(4);
            for (const p of [a, b]) {
              expect(TUNING[p.loc!.string] + p.loc!.fret).toBe(p.midi);
              expect(p.loc!.fret).toBeGreaterThanOrEqual(1);
              expect(p.loc!.fret).toBeLessThanOrEqual(n);
            }
          }
        }
      }
  });

  test("jusqu’à la case 12 on s’y arrête ; tout le manche va jusqu’à la dernière case", () => {
    for (const semi of SEMIS)
      for (const s of intervalSets(semi)) {
        expect(Math.max(...cases(alongStrings(semi, s.strings, 22, false)).flat())).toBe(12);
        expect(Math.max(...cases(alongStrings(semi, s.strings, 22, true)).flat())).toBe(22);
      }
  });

  test("les notes s’écrivent selon l’intervalle : une tierce majeure sur F♯ est A♯, une sixte mineure sur E est C, un triton sur C est G♭", () => {
    const names = (semi: number, midi: number) => intervalSpelling([[{ midi, loc: null }, { midi: midi + semi, loc: null }]], semi, "sharp").map((s) => noteName(s, "english"));
    expect(names(4, 54)).toEqual(["F#", "A#"]);
    expect(names(8, 52)).toEqual(["E", "C"]);
    expect(names(6, 48)).toEqual(["C", "Gb"]);
    expect(names(12, 58)[0]).toBe(names(12, 58)[1]);
  });

  test("12 intervalles × 12 notes : le bon nombre de lettres d’écart, sans double altération, en montant comme en descendant", () => {
    const LETTERS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7];
    for (const semi of SEMIS)
      for (let midi = 48; midi < 60; midi++)
        for (const pref of ["sharp", "flat"] as const) {
          const pair = [{ midi, loc: null }, { midi: midi + semi, loc: null }];
          const [a, b] = intervalSpelling([pair], semi, pref);
          expect((b.letter - a.letter + 7) % 7).toBe(LETTERS[semi] % 7);
          expect(Math.max(Math.abs(a.acc), Math.abs(b.acc))).toBeLessThanOrEqual(1);
          expect(intervalSpelling([[...pair].reverse()], semi, pref)).toEqual([b, a]);
        }
  });

  test("la partition suit cette écriture et n’a pas d’armure", () => {
    const pairs = alongStrings(4, [5, 4], 22, false);
    const model = buildScoreModel({ steps: pairs.flat(), kind: "path", perBeat: 2, rootPc: 0, formula: SCALES[0], accidental: "sharp", notation: "english", spelling: intervalSpelling(pairs, 4, "sharp") });
    expect(model.keySig.count).toBe(0);
    // F–A, F♯–A♯, G–B : une tierce = deux degrés d’écart sur la portée
    for (let i = 0; i < model.events.length; i += 2) expect(Math.abs(model.events[i + 1].step - model.events[i].step)).toBe(2);
  });

  test("le manche montre la paire jouée et annonce la suivante, sans écraser une note jouée", () => {
    const pairs = acrossStrings(5, 5);
    expect(pairAt(pairs, null)).toEqual({ now: pairs[0], next: pairs[1] });
    expect(pairAt(pairs, 3)).toEqual({ now: pairs[1], next: pairs[2] });
    expect(pairAt(pairs, pairs.length * 2 - 1).next).toEqual(pairs[0]);
  });
});
