import { STRING_SETS, stringGroups, stringPath, stringWindow } from "@/src/music/strings";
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

describe("Gammes corde par corde : 1 octave, 2 octaves, tout le manche (FS-108)", () => {
  const at = (path: ReturnType<typeof stringPath>) => path.map((p) => [p.loc!.string, p.loc!.fret]);

  it("C majeur sur la corde de Si, tout le manche : de la première case à la dernière", () => {
    expect(stringPath(0, scale("major"), [1], 22, "all").map((p) => p.loc!.fret)).toEqual([0, 1, 3, 5, 6, 8, 10, 12, 13, 15, 17, 18, 20, 22]);
  });

  it("C majeur sur La et Ré, 2 octaves : le même dessin douze cases plus haut", () => {
    expect(at(stringPath(0, scale("major"), [4, 3], 22, "two"))).toEqual([
      [4, 3], [4, 5], [4, 7], [4, 8], [3, 5], [3, 7], [3, 9],
      [4, 15], [4, 17], [4, 19], [4, 20], [3, 17], [3, 19], [3, 21], [3, 22],
    ]);
  });

  it("A majeur sur Mi grave et La, tout le manche : part de la corde à vide et finit au bout de la corde aiguë", () => {
    const path = stringPath(9, scale("major"), [5, 4], 22, "all");
    expect(at(path)[0]).toEqual([5, 0]);
    expect(at(path)[path.length - 1]).toEqual([4, 21]); // F♯
  });

  it("C majeur sur Sol et Si, tout le manche : sous la première tonique on reste sur la corde de Sol (0 2 4, puis C en 5)", () => {
    expect(at(stringPath(0, scale("major"), [2, 1], 22, "all")).slice(0, 5)).toEqual([[2, 0], [2, 2], [2, 4], [2, 5], [2, 7]]);
  });

  it("toutes les gammes × 12 tonalités × cordes et paires : aucune note sautée, chaque note à sa place, jamais hors du manche", () => {
    for (const sc of SCALES)
      for (let root = 0; root < 12; root++) {
        const pcs = new Set(sc.intervals.map((i) => pcOf(root + i.semi)));
        for (const n of [20, 22, 24])
          for (const set of [...STRING_SETS[1], ...STRING_SETS[2]]) {
            const one = stringPath(root, sc, set, n);
            const two = stringPath(root, sc, set, n, "two");
            const all = stringPath(root, sc, set, n, "all");
            const where = `${sc.id} ${root} cordes ${set} ${n} cases`;
            for (const path of [one, two, all])
              path.forEach((p, i) => {
                const { string, fret } = p.loc!;
                if (!set.includes(string) || fret < 0 || fret > n || TUNING[string] + fret !== p.midi) throw new Error(`${where} : note ${i} mal placée`);
                if (i) for (let m = path[i - 1].midi + 1; m < p.midi; m++) if (pcs.has(pcOf(m))) throw new Error(`${where} : note sautée`);
              });
            expect(two[0].midi).toBe(one[0].midi);
            expect(two[two.length - 1].midi - two[0].midi).toBeLessThanOrEqual(24);
            expect(two.length).toBeGreaterThanOrEqual(one.length);
            // Tout le manche : de la note la plus grave de la corde grave à la plus aiguë de la corde aiguë.
            const lo = TUNING[set[0]];
            const hi = TUNING[set[set.length - 1]] + n;
            for (let m = lo; m < all[0].midi; m++) expect(pcs.has(pcOf(m))).toBe(false);
            for (let m = all[all.length - 1].midi + 1; m <= hi; m++) expect(pcs.has(pcOf(m))).toBe(false);
          }
      }
  });

  it("le manche se cale sur l’étendue choisie, les notes éclairées restent celles de toute la corde", () => {
    const one = stringWindow(0, scale("major"), [1], 22);
    const all = stringWindow(0, scale("major"), [1], 22, "all");
    expect([one.min, one.max, all.min, all.max]).toEqual([1, 13, 0, 22]);
    expect(all.cells).toEqual(one.cells);
  });
});

describe("S’exercer › Gamme sur une corde (FS-14)", () => {
  const fretsOf = (groups: ReturnType<typeof stringGroups>) => groups.map((g) => g.map((p) => p.loc!.fret));

  it("G majeur sur la corde de Sol (maquette) : A B C en 2 4 5, D E F♯ en 7 9 11, G A B en 12 14 16, puis le retour", () => {
    expect(fretsOf(stringGroups(7, scale("major"), 2, 22, "octave"))).toEqual([
      [2, 4, 5], [7, 9, 11], [12, 14, 16],
      [16, 14, 12], [11, 9, 7], [5, 4, 2],
    ]);
  });

  it("G majeur sur la corde de Sol, tout le manche : un groupe de plus, C D E en 17 19 21", () => {
    expect(fretsOf(stringGroups(7, scale("major"), 2, 22, "all")).slice(0, 4)).toEqual([[2, 4, 5], [7, 9, 11], [12, 14, 16], [17, 19, 21]]);
  });

  it("toutes les gammes × 12 tonalités × 6 cordes : trois notes à la suite, sans corde à vide ni note sautée, jusqu’à la case 12", () => {
    for (const sc of SCALES)
      for (let root = 0; root < 12; root++) {
        const pcs = new Set(sc.intervals.map((i) => pcOf(root + i.semi)));
        for (let s = 0; s < 6; s++)
          for (const n of [20, 22, 24])
            for (const extent of ["octave", "all"] as const) {
              const where = `${sc.id} ${root} corde ${s} ${n} cases ${extent}`;
              const groups = stringGroups(root, sc, s, n, extent);
              const up = groups.slice(0, groups.length / 2);
              const line = up.flat().map((p) => p.loc!.fret);
              const want: number[] = [];
              for (let f = 1; f <= n; f++) if (pcs.has(pcOf(TUNING[s] + f))) want.push(f);
              if (up.some((g) => g.length !== 3)) throw new Error(`${where} : groupe incomplet`);
              if (line.join() !== want.slice(0, line.length).join()) throw new Error(`${where} : ${line}`);
              const left = want.slice(line.length); // ce qui n’est pas joué
              if (extent === "octave" ? left.some((f) => f <= 12) : left.length > 2) throw new Error(`${where} : s’arrête trop tôt, ${line}`);
              expect(groups.slice(up.length)).toEqual([...up].reverse().map((g) => [...g].reverse()));
            }
      }
  });
});
