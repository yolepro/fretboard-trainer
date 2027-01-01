import {
  ARP_SHAPES,
  ARP_TYPES,
  arpShapesOf,
  arpFormula,
  arpShapePlacements,
  arpUpDown,
  TRIAD_TYPES,
  triadChains,
  triadFormula,
  type ArpTypeId,
} from "@/src/music/arpeggios";
import { MIN_FRETS, SCALES, TUNING, pcOf } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const tones = (type: ArpTypeId, root: number) => new Set(arpFormula(type).intervals.map((i) => pcOf(root + i.semi)));
const C = 0;

describe("Arpèges 4 sons : 5 formes (Do La Sol Fa Ré) × ∆ 7 m7 ø", () => {
  test("chaque point est une note de l'accord, les toniques sont marquées comme telles, et les 4 notes sont présentes", () => {
    for (const { id } of ARP_TYPES)
      for (let shape = 0; shape < arpShapesOf(id).length; shape++)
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
      for (let shape = 0; shape < arpShapesOf(id).length; shape++) {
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
    const all = ARP_TYPES.filter((t) => t.id !== "dim7").map(({ id, symbol }) => ARP_SHAPES.map((name, shape) => `${symbol} — forme de ${name}\n${draw(id, shape)}`).join("\n\n")).join("\n\n");
    expect(all).toMatchSnapshot();
  });
});

describe("Arpège °7 : il sort de la gamme de Bertha", () => {
  test("C°7 : la même forme tous les 3 cases, quatre départs (1, ♭3, ♭5, ♭♭7)", () => {
    const shape = (i: number) => arpShapePlacements("dim7", i, C)[0];
    const form = (i: number) => { const n = shape(i); const min = Math.min(...n.map((x) => x.loc.fret)); return n.map((x) => `${x.loc.string}:${x.loc.fret - min}`).join(" "); };
    expect([0, 1, 2, 3].map(form)).toEqual(Array(4).fill(form(0)));
    expect([0, 1, 2, 3].map((i) => pcOf(shape(i)[0].midi))).toEqual([0, 3, 6, 9]);
    expect(shape(0).map((x) => `${x.loc.string}:${x.loc.fret}`).join(" ")).toBe("5:8 5:11 4:9 4:12 3:10 2:8 2:11 1:10 0:8 0:11");
  });
  test("ses notes sont une note sur deux de la gamme ton / demi-ton, et, une case plus haut que la basse, l’accord 7(♭9) sans sa fondamentale", () => {
    const wh = SCALES.find((s) => s.id === "wholehalf")!.intervals.map((i) => i.semi);
    expect(arpFormula("dim7").intervals.map((i) => i.semi)).toEqual(wh.filter((_, i) => i % 2 === 0));
    expect([...tones("dim7", 8)].sort((a, b) => a - b)).toEqual([2, 5, 8, 11]); // A♭°7 = B D F A♭ : 3, 5, ♭7, ♭9 de G7
  });
});

describe("Triade en octaves", () => {
  const S = ["e", "B", "G", "D", "A", "E"];
  const show = (id: "maj" | "min" | "dim", pc: number, num: number) => triadChains(id, pc, 22).find((c) => c.num === num)!.notes.map((n) => `${S[n.loc.string]}${n.loc.fret}`).join(" ");

  test("G majeur : départ fondamentale, tierce, quinte", () => {
    expect(show("maj", 7, 1)).toBe("E3 A2 A5 D5 G4 G7 B8 e7 e10");
    expect(show("maj", 7, 3)).toBe("E7 E10 A10 D9 D12 G12 B12 B15 e15");
    expect(show("maj", 7, 5)).toBe("E10 A10 A14 D12 G12 G16 B15 e15 e19");
  });

  test("toutes les triades, dans les 12 tonalités : les 3 départs, la même forme sur les 3 paires de cordes, 4 cases d'écart au plus", () => {
    for (const { id } of TRIAD_TYPES)
      for (const k of KEYS)
        for (const frets of [MIN_FRETS, 22]) {
          const list = triadChains(id, k, frets);
          const where = `${id} ${k} ${frets}`;
          expect([where, [...new Set(list.map((c) => c.num))].sort()]).toEqual([where, [1, 3, 5]]);
          const pcs = triadFormula(id).intervals.map((i) => pcOf(k + i.semi));
          list.forEach(({ num, notes }, n) => {
            if (n) expect(notes[0].loc.fret).toBeGreaterThan(list[n - 1].notes[0].loc.fret); // les flèches remontent le manche
            const from = [1, 3, 5].indexOf(num);
            expect(notes.map((x) => pcOf(x.midi))).toEqual(notes.map((_, i) => pcs[(from + i) % 3]));
            notes.forEach((x, i) => {
              expect(TUNING[x.loc.string] + x.loc.fret).toBe(x.midi);
              expect(x.root).toBe(pcOf(x.midi) === k);
              expect(x.loc.fret >= 0 && x.loc.fret <= frets).toBe(true);
              if (i) expect(x.midi).toBeGreaterThan(notes[i - 1].midi);
              if (i % 3) expect(Math.abs(x.loc.fret - notes[i - 1].loc.fret)).toBeLessThanOrEqual(4);
              if (i >= 3) {
                expect(x.midi - notes[i - 3].midi).toBe(12);
                expect(x.loc.string).toBe(notes[i - 3].loc.string - 2);
              }
            });
          });
        }
  });
});
