import {
  ARP_SHAPES,
  ARP_TYPES,
  arpFormula,
  arpGroupsUpDown,
  arpRoutes,
  arpShapePlacements,
  arpTwoStringGroups,
  arpUpDown,
  type ArpTypeId,
} from "@/src/music/arpeggios";
import { TUNING, pcOf } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const tones = (type: ArpTypeId, root: number) => new Set(arpFormula(type).intervals.map((i) => pcOf(root + i.semi)));
const C = 0;

describe("Arpèges 4 sons : 5 formes (Do La Sol Fa Ré) × ∆ 7 m7 ø", () => {
  test("chaque point est une note de l'accord, les toniques sont marquées comme telles, et les 4 notes sont présentes", () => {
    for (const { id } of ARP_TYPES)
      for (let shape = 0; shape < 5; shape++)
        for (const k of KEYS) {
          const pl = arpShapePlacements(id, shape, k);
          expect(pl.length).toBeGreaterThan(0); // la forme tient sur le manche dans toutes les tonalités
          pl.forEach((notes) => {
            const t = tones(id, k);
            notes.forEach((n) => {
              expect(t.has(pcOf(n.midi))).toBe(true);
              expect(n.root).toBe(pcOf(n.midi) === pcOf(k));
              expect(TUNING[n.loc.string] + n.loc.fret).toBe(n.midi);
            });
            expect(new Set(notes.map((n) => pcOf(n.midi)))).toEqual(t);
          });
        }
  });

  test("une forme est jouable : 6 cases au plus d'écart, et 1 à 3 notes par corde", () => {
    for (const { id } of ARP_TYPES)
      for (let shape = 0; shape < 5; shape++) {
        const notes = arpShapePlacements(id, shape, C)[0];
        const frets = notes.map((n) => n.loc.fret);
        expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(6);
        for (let s = 0; s < 6; s++) {
          const n = notes.filter((x) => x.loc.string === s).length;
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(3);
        }
      }
  });

  test("les formes voisines s'enchaînent par une tonique commune (Do → La → Sol → Fa → Ré → Do), dans les 12 tonalités", () => {
    for (const { id } of ARP_TYPES)
      for (let shape = 0; shape < 5; shape++)
        for (const k of KEYS) {
          const routes = arpRoutes(id, shape, k, true);
          if (!routes.length) throw new Error(`${id} : pas de passage de ${ARP_SHAPES[shape]} à ${ARP_SHAPES[(shape + 1) % 5]} en ${k}`);
          routes.forEach((r) => {
            r.slice(1).forEach((n, i) => expect(n.midi).toBeGreaterThan(r[i].midi)); // ça monte
            r.forEach((n) => expect(tones(id, k).has(pcOf(n.midi))).toBe(true));
          });
        }
  });

  test("montée puis descente en miroir exact (la note du haut deux fois) ; « partir de la tonique » saute les notes sous la première tonique", () => {
    const notes = arpShapePlacements("maj7", 0, C)[0];
    const path = arpUpDown(notes, false);
    expect(path).toHaveLength(notes.length * 2);
    expect(path.map((p) => p.midi)).toEqual([...notes.map((n) => n.midi), ...notes.map((n) => n.midi).reverse()]);
    const fromRoot = arpUpDown(notes, true);
    expect(pcOf(fromRoot[0].midi)).toBe(C);
  });

  test("les 20 formes, telles que validées sur l'image de contrôle (controle_schemas.png)", () => {
    // Dessin texte : une ligne par case, colonnes = cordes de mi grave à mi aigu ; R = tonique, o = autre note.
    const draw = (id: ArpTypeId, shape: number) => {
      const notes = arpShapePlacements(id, shape, C)[0];
      const min = Math.min(...notes.map((n) => n.loc.fret));
      const max = Math.max(...notes.map((n) => n.loc.fret));
      const rows: string[] = [];
      for (let f = min; f <= max; f++)
        rows.push([5, 4, 3, 2, 1, 0].map((s) => { const n = notes.find((x) => x.loc.string === s && x.loc.fret === f); return n ? (n.root ? "R" : "o") : "|"; }).join(" "));
      return rows.join("\n");
    };
    const all = ARP_TYPES.map(({ id, symbol }) => ARP_SHAPES.map((name, shape) => `${symbol} — forme de ${name}\n${draw(id, shape)}`).join("\n\n")).join("\n\n");
    expect(all).toMatchSnapshot();
  });
});

describe("Arpèges « 3 sons sur 2 cordes »", () => {
  test("tonique sur la corde grave, tierce et quinte sur la suivante, sur Mi-La, Ré-Sol puis Si-Mi, une octave plus haut à chaque fois", () => {
    for (const { id } of ARP_TYPES)
      for (const k of KEYS) {
        const groups = arpTwoStringGroups(id, k, false);
        expect(groups).toHaveLength(3);
        const f = arpFormula(id);
        const semi = (num: number) => f.intervals.find((i) => i.num === num)!.semi;
        groups.forEach((g, i) => {
          const [lo, hi] = [[5, 4], [3, 2], [1, 0]][i];
          expect(g.map((n) => n.loc.string)).toEqual([lo, hi, hi]);
          expect(g.map((n) => n.midi - g[0].midi)).toEqual([0, semi(3), semi(5)]);
          expect(pcOf(g[0].midi)).toBe(k);
          if (i) expect(g[0].midi - groups[i - 1][0].midi).toBe(12);
        });
      }
  });

  test("avec la 7e : elle vient d'abord, sur la corde grave, juste sous la tonique (∆ : 7e majeure, sinon 7e mineure)", () => {
    for (const { id } of ARP_TYPES) {
      const g = arpTwoStringGroups(id, C, true)[0];
      expect(g[1].midi - g[0].midi).toBe(id === "maj7" ? 1 : 2);
      expect(g[0].loc.string).toBe(g[1].loc.string);
    }
  });

  test("montée par groupes puis descente en miroir : chaque groupe à l'envers, la note du haut deux fois", () => {
    const groups = arpTwoStringGroups("m7", C, false);
    const seq = arpGroupsUpDown(groups).map((n) => n.midi);
    const up = groups.flat().map((n) => n.midi);
    expect(seq).toEqual([...up, ...up.slice().reverse()]);
  });
});
