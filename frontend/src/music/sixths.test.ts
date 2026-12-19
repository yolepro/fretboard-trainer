// Les accords 6, m6 et °7 : leurs notes, leur nom de degré, leur gamme pour improviser, leur shell voicing.
import { guideChords } from "@/src/music/guides";
import { degreeOver, improChords } from "@/src/music/impro";
import { QUALITIES, chordLabel, type Progression } from "@/src/music/progressions";
import { shellAt } from "@/src/music/shells";

const prog = (steps: [number, string][], minor = false): Progression => ({
  id: "t", name: "t", roman: "", meta: "", minor, steps: steps.map(([s, q]) => [s, q === "m6" ? "m" : q === "°7" ? "°" : "", q, ""]),
});
const NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const names = (pcs: number[]) => pcs.map((p) => NAMES[p]);

describe("Les notes et les degrés", () => {
  test("C6 = C E G A, Cm6 = C E♭ G A, C°7 = C E♭ G♭ A (la 7e diminuée : ♭♭7)", () => {
    expect(QUALITIES["6"]).toEqual([0, 4, 7, 9]);
    expect(QUALITIES.m6).toEqual([0, 3, 7, 9]);
    expect(QUALITIES["°7"]).toEqual([0, 3, 6, 9]);
  });
  test("la note A s’appelle « 6 » sur C6 et Cm6, « ♭♭7 » sur C°7", () => {
    const ch = (quality: string) => ({ root: 0, quality, roman: "", pcs: [] });
    expect(chordLabel(ch("6"), 9)).toBe("6");
    expect(chordLabel(ch("m6"), 9)).toBe("6");
    expect(chordLabel(ch("°7"), 9)).toBe("bb7");
    expect(chordLabel(ch("°7"), 6)).toBe("b5");
  });
  test("notes guides : la 3ce et la 6te (C6 : E et A ; Cm6 : E♭ et A), la 3ce et la ♭♭7 du °7", () => {
    const [c6, cm6, cdim] = guideChords(prog([[0, "6"], [0, "m6"], [0, "°7"]]), 0);
    expect([c6.third, c6.seventh, c6.thirdLabel, c6.seventhLabel]).toEqual([4, 9, "3", "6"]);
    expect([cm6.third, cm6.seventh, cm6.seventhLabel]).toEqual([3, 9, "6"]);
    expect([cdim.third, cdim.seventh, cdim.seventhLabel]).toEqual([3, 9, "♭♭7"]);
  });
});

describe("La gamme pour improviser", () => {
  test("C6 en C : ionien ; Gm6 en Gm (sur B♭) : dorien, avec le E de l’accord", () => {
    const [c6] = improChords(prog([[0, "6"]]), 0);
    expect(c6.scale.name).toBe("Ionien");
    const [gm6] = improChords(prog([[9, "m6"]], true), 10);
    expect(gm6.scale.name).toBe("Dorien");
    expect(names(gm6.scale.pcs)).toContain("E");
  });
  test("E♭°7 : la gamme diminuée ton / demi-ton (8 notes, les 4 de l’accord et une note un ton au-dessus de chacune)", () => {
    const [dim] = improChords(prog([[3, "°7"]]), 0);
    expect(dim.scale.name).toBe("Diminuée ton / demi-ton");
    expect(names(dim.scale.pcs)).toEqual(["E♭", "F", "G♭", "A♭", "A", "B", "C", "D"]);
    expect(dim.fifth).toBe(9); // la ♭5 : A
    expect(degreeOver(dim, 9)).toBe("♭5");
    expect(degreeOver(dim, 0)).toBe("♭♭7");
    expect(dim.penta.name).toBe("Penta mineure");
  });
});

describe("Les shell voicings", () => {
  test("C6 basse sur Mi : 1 – 6 – 3 (C, A, E) ; Cm6 : 1 – 6 – ♭3", () => {
    const s = shellAt("6", 6, 8, 0);
    expect(s.ok).toBe(true);
    expect(s.notes.map((n) => n.label)).toEqual(["1", "6", "3"]);
    expect(shellAt("m6", 6, 8, 0).notes.map((n) => n.label)).toEqual(["1", "6", "♭3"]);
  });
  test("C°7 basse sur La : 1 – ♭5 – ♭♭7 – ♭3, comme le ø avec la 7e un demi-ton plus bas", () => {
    const s = shellAt("°7", 5, 3, 0);
    expect(s.ok).toBe(true);
    expect(s.notes.map((n) => n.label)).toEqual(["1", "♭5", "♭♭7", "♭3"]);
  });
});
