import { STRING_SETS, stringPath, stringWindow } from "@/src/music/strings";
import { SCALES, TUNING, cellKey, pcOf } from "@/src/music/theory";

const scale = (id: string) => SCALES.find((s) => s.id === id)!;
const SEVEN = ["major", "dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian"];
const frets = (keys: Iterable<string>, string: number) =>
  [...keys].map((k) => k.split(":").map(Number)).filter(([s]) => s === string).map(([, f]) => f).sort((a, b) => a - b);

describe("Gammes corde par corde", () => {
  it("6 cordes seules, puis 5 paires de cordes voisines, du grave à l’aigu", () => {
    expect(STRING_SETS[1]).toEqual([[5], [4], [3], [2], [1], [0]]);
    expect(STRING_SETS[2]).toEqual([[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]]);
  });

  it("A dorien sur la corde de Ré : 0 2 4 5 7 9 10 12…, rien sur les autres cordes", () => {
    const w = stringWindow(9, scale("dorian"), [3], 22);
    expect(frets(w.cells!, 3)).toEqual([0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 17, 19, 21, 22]);
    [0, 1, 2, 4, 5].forEach((s) => expect(frets(w.cells!, s)).toEqual([]));
  });

  it("7 modes × 12 tonalités × cordes et paires × 20 à 24 cases : toutes les notes de la gamme, seulement elles", () => {
    for (const id of SEVEN)
      for (let root = 0; root < 12; root++)
        for (const n of [20, 22, 24])
          for (const set of [...STRING_SETS[1], ...STRING_SETS[2]]) {
            const pcs = new Set(scale(id).intervals.map((i) => pcOf(root + i.semi)));
            const w = stringWindow(root, scale(id), set, n);
            for (let s = 0; s < 6; s++)
              for (let f = 0; f <= n; f++) {
                const want = set.includes(s) && pcs.has(pcOf(TUNING[s] + f));
                if (w.cells!.has(cellKey(s, f)) !== want) throw new Error(`${id} ${root} cordes ${set} : corde ${s} case ${f}`);
              }
          }
  });

  it("C majeur sur la corde de Si : la gamme se lit en cases, 1 3 5 6 8 10 12 13", () => {
    expect(stringPath(0, scale("major"), [1], 22).map((p) => p.loc!.fret)).toEqual([1, 3, 5, 6, 8, 10, 12, 13]);
  });

  it("C majeur sur La et Ré : 1 à 4 sur la corde grave, 5 à 8 sur la corde aiguë", () => {
    const path = stringPath(0, scale("major"), [4, 3], 22);
    expect(path.map((p) => [p.loc!.string, p.loc!.fret])).toEqual([[4, 3], [4, 5], [4, 7], [4, 8], [3, 5], [3, 7], [3, 9], [3, 10]]);
  });

  it("toutes les gammes : la lecture monte depuis la tonique, chaque note sonne sa case, sans trou jusqu’à l’octave", () => {
    for (const sc of SCALES)
      for (let root = 0; root < 12; root++)
        for (const n of [20, 22, 24])
          for (const set of [...STRING_SETS[1], ...STRING_SETS[2]]) {
            const path = stringPath(root, sc, set, n);
            const semis = [...sc.intervals.map((i) => i.semi), 12].sort((a, b) => a - b);
            expect(pcOf(path[0].midi)).toBe(root);
            path.forEach((p, i) => {
              expect(p.midi - path[0].midi).toBe(semis[i]);
              expect(TUNING[p.loc!.string] + p.loc!.fret).toBe(p.midi);
              expect(set).toContain(p.loc!.string);
              expect(p.loc!.fret).toBeLessThanOrEqual(n);
            });
            // Sur deux cordes l’octave tient toujours ; sur une seule, si elle dépasse le manche, on s’arrête au bout.
            if (set.length === 2) expect(path).toHaveLength(semis.length);
            else if (path.length < semis.length) expect(path[0].loc!.fret + semis[path.length]).toBeGreaterThan(n);
          }
  });
});
