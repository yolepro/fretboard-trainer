// S'exercer › Enchaînement d'arpèges, vers la caisse (FS-82) : monter le plus haut possible avec le moins de notes.
// À partir de la dernière fondamentale avant le Mi aigu, deux notes par corde jusqu'au bout.
import { ARP_SHAPES, ARP_TYPES, arpRoutes, arpTwoStringGroups, type ArpNote, type ArpTypeId } from "./arpeggios";
import { FRET_COUNT, TUNING } from "./theory";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const G = 7;
const S = ["e", "B", "G", "D", "A", "E"];
const at = (n: ArpNote) => `${S[n.loc.string]}${n.loc.fret}`;
const route = (type: ArpTypeId, from: string, pc: number, k = 0) => arpRoutes(type, ARP_SHAPES.indexOf(from), pc, true)[k].map(at);

test("G7, Ré → Do : les 3 dernières notes sont la 5 en case 15, la ♭7 en case 13, la 1 en case 15", () => {
  expect(route("dom7", "Ré", G)).toEqual(["E7", "E10", "A8", "A10", "D9", "D12", "G10", "G12", "B12", "B15", "e13", "e15"]);
});

test("G7 et Gm7, Sol → Fa 1/2 : la dernière note est la 5 en case 10", () => {
  expect(route("dom7", "Sol", G).slice(-2)).toEqual(["e7", "e10"]);
  expect(route("m7", "Sol", G).slice(-2)).toEqual(["e6", "e10"]);
});

test("Cm7, Sol → Fa : du C case 8 au G case 15", () => {
  const r = route("m7", "Sol", 0);
  expect([r[0], r[r.length - 1]]).toEqual(["E8", "e15"]);
});

test("tous les accords, tonalités et schémas : ça finit par deux notes sur le Mi aigu, sans note sautée ni écart de plus de 4 cases", () => {
  for (const { id } of ARP_TYPES) for (const pc of KEYS) ARP_SHAPES.forEach((_, s) => {
    const routes = arpRoutes(id, s, pc, true);
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      const where = `${id} ${pc} ${ARP_SHAPES[s]} ${r.map(at).join(" ")}`;
      const top = r.filter((n) => n.loc.string === 0);
      // Seule exception : la place manque au bout du manche.
      if (top.length < 2) expect([where, Math.max(...r.map((n) => n.loc.fret)) + 4 > FRET_COUNT]).toEqual([where, true]);
      r.forEach((n, i) => {
        expect(TUNING[n.loc.string] + n.loc.fret).toBe(n.midi);
        if (!i) return;
        expect([where, n.midi - r[i - 1].midi <= 4 && n.midi > r[i - 1].midi]).toEqual([where, true]); // la note suivante de l'accord
        if (n.loc.string === r[i - 1].loc.string) expect([where, n.loc.fret - r[i - 1].loc.fret <= 4]).toEqual([where, true]);
      });
    }
  });
});

test("le doublon : G7 et G∆7, Sol → Fa, sont note pour note « Triade en octaves » avec la 7e", () => {
  for (const id of ["dom7", "maj7"] as ArpTypeId[]) expect(route(id, "Sol", G)).toEqual(arpTwoStringGroups(id, G, true).flat().map(at));
});
