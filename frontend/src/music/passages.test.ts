// S'exercer › Trouver les passages (FS-114) : glisser d'une position à la suivante. Les valeurs attendues viennent de la
// feuille « Gammes majeures, glissés ascendants » et des deux exercices décrits par l'utilisateur.
import { linkedPositions, neckRoute, pairRoutes, passagesDown, passagesUp, passageScale, roundTrip, squares, squareOutline } from "./passages";
import { SCALES, TUNING, pcOf } from "./theory";
import { pickSlides } from "./fingering";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const DEG = [0, 2, 4, 5, 7, 9, 11];
const degree = (root: number, string: number, fret: number) => DEG.indexOf(pcOf(TUNING[string] + fret - root)) + 1;
const frets = (steps: { loc?: { fret: number } | null }[]) => steps.map((s) => s.loc!.fret);
const box = (root: number, pos: number, n = 22) => linkedPositions(root, n).find((b) => b.pos === pos)!;

// La feuille : par schéma, la tonique, les cases des cordes 6 à 1, et les cordes fléchées (0 = Mi aigu… 5 = Mi grave).
const SHEET = [
  { root: 7, rows: ["2 3 5", "2 3 5", "2 4 5", "2 4 5", "3 5", "2 3 5"], arrows: [4, 3, 2] },
  { root: 5, rows: ["3 5 6", "3 5", "2 3 5", "2 3 5", "3 5 6", "3 5 6"], arrows: [5, 2, 1, 0] },
  { root: 2, rows: ["2 3 5", "2 4 5", "2 4 5", "2 4", "2 3 5", "2 3 5"], arrows: [5, 4, 3, 0] },
  { root: 0, rows: ["3 5", "2 3 5", "2 3 5", "2 4 5", "3 5 6", "3 5"], arrows: [3, 2, 1] },
  { root: 9, rows: ["2 4 5", "2 4 5", "2 4", "1 2 4", "2 3 5", "2 4 5"], arrows: [5, 4, 1, 0] },
];

describe("Les passages d’une position à la suivante", () => {
  test("les 5 schémas de la feuille sont les 5 positions, avec exactement les mêmes flèches", () => {
    SHEET.forEach((sh, i) => {
      const all = linkedPositions(sh.root, 24);
      const at = all.findIndex((b) => b.pos === i && b.rows[5].join(" ") === sh.rows[0]);
      expect([5, 4, 3, 2, 1, 0].map((s) => all[at].rows[s].join(" "))).toEqual(sh.rows);
      expect(passagesUp(all[at], all[at + 1]).map((p) => p.string).sort()).toEqual([...sh.arrows].sort());
    });
  });

  test("G, de la position 1 à la 2 : La, Ré et Sol glissent de la case 5 à la case 7", () => {
    const all = linkedPositions(7, 22);
    const i = all.findIndex((b) => b.pos === 0);
    expect(passagesUp(all[i], all[i + 1])).toEqual([4, 3, 2].map((string) => ({ string, from: 5, to: 7 })));
  });

  test("12 tonalités × tout le manche : toujours 2 cases ; en montant 1→2, 4→5 ou 5→6, en descendant 7→6, 3→2 ou 6→5", () => {
    for (const root of KEYS)
      for (const n of [20, 22, 24]) {
        const all = linkedPositions(root, n);
        for (let i = 0; i + 1 < all.length; i++) {
          expect(all[i + 1].pos).toBe((all[i].pos + 1) % 5);
          for (const p of passagesUp(all[i], all[i + 1])) {
            expect(p.to - p.from).toBe(2);
            expect(["1>2", "4>5", "5>6"]).toContain(`${degree(root, p.string, p.from)}>${degree(root, p.string, p.to)}`);
          }
          for (const p of passagesDown(all[i], all[i + 1])) {
            expect(p.from - p.to).toBe(2);
            expect(["7>6", "3>2", "6>5"]).toContain(`${degree(root, p.string, p.from)}>${degree(root, p.string, p.to)}`);
          }
        }
      }
  });
});

describe("Le carré : 7-1 et 3-4 sur deux cordes voisines", () => {
  test("G, position 1 : un carré sur Mi et La, un autre sur Ré et Sol", () => {
    const b = linkedPositions(7, 22).find((x) => x.pos === 0)!;
    expect(squares(7, b)).toEqual([
      { string: 5, fret: 2, shift: 0 },
      { string: 3, fret: 4, shift: 0 },
    ]);
  });

  test("C, position 4 : entre Sol et Si, le carré est décalé d’une case", () => {
    expect(squares(0, box(0, 3))).toContainEqual({ string: 2, fret: 4, shift: 1 });
  });

  test("12 tonalités × 5 positions : toujours deux carrés, faits de 7, 1, 3 et 4", () => {
    for (const root of KEYS)
      for (const b of linkedPositions(root, 24)) {
        const q = squares(root, b);
        expect(q).toHaveLength(2);
        for (const { string, fret, shift } of q) {
          expect([degree(root, string, fret), degree(root, string, fret + 1)]).toEqual([7, 1]);
          expect([degree(root, string - 1, fret + shift), degree(root, string - 1, fret + shift + 1)]).toEqual([3, 4]);
          expect(shift).toBe(string === 2 ? 1 : 0);
        }
      }
  });

  test("le contour suit le décalage : 4 coins pour un carré droit, 8 pour un carré décalé", () => {
    expect(squareOutline({ top: [10, 50], bottom: [10, 50], y0: 0, y1: 20, y2: 40 })).toHaveLength(4);
    expect(squareOutline({ top: [30, 70], bottom: [10, 50], y0: 0, y1: 20, y2: 40 })).toHaveLength(8);
  });
});

describe("Exercice 1 : aller-retour entre deux positions", () => {
  test("G, positions 1 et 2 : 5→6 sur La en montant, 7→6 sur Ré en descendant, et on finit où l’on a commencé", () => {
    const r = pairRoutes(7, 22).find((x) => x.from.pos === 0)!;
    expect(r.up).toEqual({ string: 4, from: 5, to: 7 });
    expect(r.down).toEqual({ string: 3, from: 4, to: 2 });
    const t = roundTrip(r, false);
    expect(frets(t.steps)).toEqual([
      2, 3, 5, 2, 3, 5, 7, 4, 5, 7, 4, 5, 7, 5, 7, 8, 5, 7, 8, // montée
      7, 5, 8, 7, 5, 7, 5, 4, 7, 5, 4, 2, 5, 3, 2, 5, 3, 2, // descente
    ]);
    expect(t.slides.map((i) => [frets(t.steps)[i - 1], frets(t.steps)[i]])).toEqual([[5, 7], [4, 2]]);
  });

  test("en boucle, la première note n’est pas jouée deux fois", () => {
    const r = pairRoutes(7, 22)[0];
    const once = roundTrip(r, false).steps;
    expect(roundTrip(r, true).steps).toEqual(once.slice(0, -1));
    expect(once[once.length - 1]).toEqual(once[0]);
  });

  test("12 tonalités : les 5 enchaînements existent, chaque note suit la gamme, dans la bonne position, sans glisser vers une corde à vide", () => {
    for (const root of KEYS)
      for (const n of [20, 22, 24]) {
        const routes = pairRoutes(root, n);
        expect(new Set(routes.map((r) => r.from.pos)).size).toBe(5);
        for (const r of routes) {
          expect([degree(root, r.up.string, r.up.from), degree(root, r.up.string, r.up.to)]).toEqual([5, 6]);
          expect([degree(root, r.down.string, r.down.from), degree(root, r.down.string, r.down.to)]).toEqual([7, 6]);
          expect(r.down.string).toBe(r.up.string - 1);
          expect(r.down.to).toBeGreaterThanOrEqual(1);
          const t = roundTrip(r, false);
          t.steps.forEach((s, i) => {
            const b = t.boxes[t.at[i]];
            if (!b.rows[s.loc!.string].includes(s.loc!.fret)) throw new Error(`${root} : note ${i} hors de sa position`);
            if (TUNING[s.loc!.string] + s.loc!.fret !== s.midi || s.loc!.fret > n) throw new Error(`${root} : note ${i} mal placée`);
            if (i) {
              const d = degree(root, s.loc!.string, s.loc!.fret) - degree(root, t.steps[i - 1].loc!.string, t.steps[i - 1].loc!.fret);
              if (Math.abs(d) !== 1 && Math.abs(d) !== 6) throw new Error(`${root} : saut à la note ${i}`);
            }
          });
        }
      }
  });
});

describe("Exercice 2 : remonter tout le manche", () => {
  test("Ab, départ position 5 : 1 3 4 sur Mi et La, glissé, 3 5 6 sur Ré et Sol, glissé, 6 8 9 sur Si et Mi, dernier glissé case 11", () => {
    const r = neckRoute(8, "4-5", 22)!;
    expect(frets(r.steps)).toEqual([1, 3, 4, 1, 3, 4, 6, 3, 5, 6, 3, 5, 6, 8, 6, 8, 9, 6, 8, 9, 11]);
    expect(r.boxes.map((b) => b.pos + 1)).toEqual([5, 1, 2, 3]);
    expect(r.slides).toEqual([6, 13, 20]);
    const last = r.steps[r.steps.length - 1].loc!;
    expect([last.string, last.fret, degree(8, last.string, last.fret)]).toEqual([0, 11, 5]);
  });

  test("départ position 1 : 7 1 2, 3 4 5, glissé sur 6, toutes les deux cordes", () => {
    const r = neckRoute(7, "5-6", 22)!;
    expect(r.steps.map((s) => degree(7, s.loc!.string, s.loc!.fret))).toEqual([7, 1, 2, 3, 4, 5, 6, 7, 1, 2, 3, 4, 5, 6, 7, 1, 2, 3, 4, 5, 6]);
    expect(r.boxes.map((b) => b.pos + 1)).toEqual([1, 2, 3, 4]);
  });

  test("les deux routes tiennent dans les 12 tonalités sur 22 cases : 21 notes de suite, chacune dans sa position", () => {
    for (const root of KEYS)
      for (const kind of ["4-5", "5-6"] as const) {
        const r = neckRoute(root, kind, 22);
        if (!r) throw new Error(`${root} ${kind} : ne tient pas`);
        expect(r.steps).toHaveLength(21);
        r.steps.forEach((s, i) => {
          expect(r.boxes[r.at[i]].rows[s.loc!.string]).toContain(s.loc!.fret);
          if (i) expect([1, 2]).toContain(s.midi - r.steps[i - 1].midi);
        });
      }
  });

  test("sur 20 cases, une route qui ne tient pas le dit au lieu de sortir du manche", () => {
    expect(neckRoute(6, "4-5", 20)).toBeNull();
    expect(neckRoute(6, "5-6", 20)).not.toBeNull();
  });
});

describe("La gamme et le médiator", () => {
  test("D dorien, A mineur, C mineure harmonique : la carte s’ouvre sur C majeur", () => {
    expect([passageScale(2, "dorian"), passageScale(9, "minor"), passageScale(0, "harmonic")]).toEqual([0, 0, 0]);
    for (const s of SCALES) for (const k of KEYS) expect(KEYS).toContain(passageScale(k, s.id));
  });

  test("une note glissée n’a pas de coup de médiator, l’aller-retour reprend après elle", () => {
    expect(pickSlides(5, [2])).toEqual(["down", "up", null, "down", "up"]);
  });
});
