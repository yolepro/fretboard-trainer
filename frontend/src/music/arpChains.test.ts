// S'exercer › Enchaînement d'arpèges (FS-82) : monter le plus haut possible avec le moins de notes. Deux notes par corde,
// et un nom qui dit la note de départ sur le Mi grave : 1, 3, 5 ou 7.
import { ARP_TYPES, arpChains, triadChains, type ArpNote, type ArpTypeId } from "./arpeggios";
import { MIN_FRETS, TUNING } from "./theory";

const KEYS = Array.from({ length: 12 }, (_, i) => i);
const [C, G] = [0, 7];
const S = ["e", "B", "G", "D", "A", "E"];
const at = (n: ArpNote) => `${S[n.loc.string]}${n.loc.fret}`;
const chain = (type: ArpTypeId, pc: number, num: number) => arpChains(type, pc, 22).find((c) => c.num === num)!.notes.map(at).join(" ");

test("C∆7 : les quatre départs remontent le manche dans l’ordre 3, 5, 7, 1", () => {
  expect(arpChains("maj7", C, 22).map((c) => `${c.label} ${at(c.notes[0])}-${at(c.notes[11])}`)).toEqual(["3 E0-e8", "5 E3-e12", "7 E7-e15", "1 E8-e19", "3 E12-e20"]);
  expect(chain("maj7", C, 3)).toBe("E0 E3 A2 A3 D2 D5 G4 G5 B5 B8 e7 e8");
});

test("les exemples de G : G7 départ sur la 3 finit 5 (case 15), ♭7 (13), 1 (15) ; G7 et Gm7 départ sur la ♭7 finissent sur la 5, case 10", () => {
  expect(chain("dom7", G, 3)).toBe("E7 E10 A8 A10 D9 D12 G10 G12 B12 B15 e13 e15");
  expect(chain("dom7", G, 7)).toMatch(/e7 e10$/);
  expect(chain("m7", G, 7)).toMatch(/e6 e10$/);
});

test("Cm7, départ sur la 1 : du C case 8, par le G case 15, au B♭ case 18", () => {
  expect(chain("m7", C, 1)).toMatch(/^E8 .* e15 e18$/);
});

test("tous les accords, tonalités et longueurs de manche : les 4 départs, sans doublon, 2 notes par corde, jamais plus de 4 cases d’écart", () => {
  for (const { id } of ARP_TYPES) for (const pc of KEYS) for (const frets of [MIN_FRETS, 22]) {
    const list = arpChains(id, pc, frets);
    const where = `${id} ${pc} ${frets}`;
    if (frets === 22) expect([where, [...new Set(list.map((c) => c.num))].sort()]).toEqual([where, [1, 3, 5, 7]]);
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list.map((c) => c.notes.map(at).join())).size).toBe(list.length);
    list.forEach(({ notes }, k) => {
      if (k) expect(notes[0].loc.fret).toBeGreaterThan(list[k - 1].notes[0].loc.fret); // les flèches remontent le manche
      expect(notes.map((n) => n.loc.string)).toEqual([5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0]);
      expect(notes[11].loc.fret).toBeGreaterThan(notes[0].loc.fret + 5); // ça monte vraiment
      notes.forEach((n, i) => {
        expect(TUNING[n.loc.string] + n.loc.fret).toBe(n.midi);
        expect(n.loc.fret >= 0 && n.loc.fret <= frets).toBe(true);
        if (!i) return;
        expect(n.midi - notes[i - 1].midi).toBeGreaterThan(0);
        expect(n.midi - notes[i - 1].midi).toBeLessThanOrEqual(4); // la note suivante de l'accord, sans saut
        expect(Math.abs(n.loc.fret - notes[i - 1].loc.fret)).toBeLessThanOrEqual(4);
      });
    });
  }
});

test("départ sur la 7 en G∆7 : c’est la triade en octaves, la 7e en plus devant chaque fondamentale", () => {
  const rest = arpChains("maj7", G, 22).find((c) => c.num === 7)!.notes.filter((_, i) => i % 4 !== 0).map(at);
  expect(rest).toEqual(triadChains("maj", G, 22).find((c) => c.num === 1)!.notes.map(at));
});
