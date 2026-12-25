// La note de caractère de chaque mode, mise en valeur dans Improviser (FS-103).
import { improCells, improChords, modesFor, scaleIn, type ImproScaleMode } from "@/src/music/impro";
import { ONE_MODE_GROUP, improFamilyGroups, improProgById } from "@/src/music/improProgs";
import { noteName } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const FRETS = 22;
const colourOf = (id: string, key = 0) => improChords(improProgById(id), key)[0].colour!;
const cells = (id: string, mode: ImproScaleMode = "chord", key = 0, chord = 0) => improCells(improChords(improProgById(id), key)[chord], null, { mode, targets: "arp", lo: 0, hi: FRETS, wholeNeck: true });

describe("La note de caractère", () => {
  test.each([
    ["one-ionian", "7", "B"],
    ["one-lydian", "♯4", "F#"],
    ["one-mixolydian", "♭7", "Bb"],
    ["one-aeolian", "♭6", "Ab"],
    ["one-dorian", "6", "A"],
    ["one-phrygian", "♭2", "Db"],
    ["one-locrian", "♭5", "Gb"],
  ])("%s sur C : la %s, %s", (id, label, note) => {
    const c = colourOf(id);
    expect([c.label, noteName(c.pc, "english", label.startsWith("♯") ? "sharp" : "flat")]).toEqual([label, note]);
  });

  test("elle distingue vraiment le mode : absente de l’ionien (modes majeurs) ou de l’éolien (modes mineurs), les deux références", () => {
    const pcs = (id: string) => improChords(improProgById(id), 0)[0].scale.pcs;
    for (const id of ["one-lydian", "one-mixolydian"]) expect(pcs("one-ionian")).not.toContain(colourOf(id).pc);
    for (const id of ["one-dorian", "one-phrygian", "one-locrian"]) expect(pcs("one-aeolian")).not.toContain(colourOf(id).pc);
  });

  test("tous les modes et vamps × 12 tonalités : la note est dans la gamme de l’accord, et seule elle est marquée", () => {
    for (const p of improFamilyGroups("modal").flatMap((g) => g.items))
      for (const key of KEYS)
        improChords(p, key).forEach((c, i) => {
          expect(c.scale.pcs).toContain(c.colour!.pc);
          const marked = cells(p.id, "chord", key, i).filter((x) => x.colour);
          expect(new Set(marked.map((x) => x.pc))).toEqual(new Set([c.colour!.pc]));
        });
  });

  test("deux accords dorien (Am7, Cm7) : la 6 de chacun, F♯ puis A", () => {
    expect(improChords(improProgById("dorian-i-iii"), 0).map((c) => c.colour!.pc)).toEqual([6, 9]); // Am7, Cm7
  });

  test("C phrygien, C éolien : la couleur du mode n’est plus en rouge ; F sur C ionien le reste", () => {
    expect(cells("one-phrygian").some((c) => c.pc === 1 && c.avoid)).toBe(false);
    expect(cells("one-aeolian").some((c) => c.pc === 8 && c.avoid)).toBe(false);
    expect(cells("one-ionian").some((c) => c.pc === 5 && c.avoid)).toBe(true);
  });

  test("en penta : marquée seulement si la penta la contient (la ♯4 du lydien oui, la 6 du dorien non)", () => {
    expect(cells("one-lydian", "penta").some((c) => c.colour)).toBe(true);
    expect(cells("one-dorian", "penta").some((c) => c.colour)).toBe(false);
    for (const p of ONE_MODE_GROUP.items)
      for (const m of modesFor(p)) {
        const c = improChords(p, 0)[0];
        expect(cells(p.id, m).some((x) => x.colour)).toBe(scaleIn(c, m).pcs.includes(c.colour!.pc));
      }
  });

  test("hors des progressions modales, aucune note de caractère", () => {
    for (const f of ["cadence", "tonal", "grid"] as const)
      for (const p of improFamilyGroups(f).flatMap((g) => g.items)) for (const c of improChords(p, 0)) expect(c.colour).toBeUndefined();
  });
});
