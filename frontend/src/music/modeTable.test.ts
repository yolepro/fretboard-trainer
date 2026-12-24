import { modeTable } from "@/src/music/modeTable";

const rows = () => modeTable().flatMap((g) => g.rows);

describe("Tableau des modes (FS-103)", () => {
  it("les modes à tierce majeure d’un côté, à tierce mineure de l’autre, la référence en tête", () => {
    expect(modeTable().map((g) => [g.kind, g.rows.map((r) => r.id)])).toEqual([
      ["major", ["major", "lydian", "mixolydian"]],
      ["minor", ["minor", "dorian", "phrygian", "locrian"]],
    ]);
    const third = { major: 4, minor: 3 };
    modeTable().forEach((g) => g.rows.forEach((r) => expect(r.cells[third[g.kind]]).not.toBeNull()));
  });

  it("ce qui change par rapport à l’ionien : ♯4 en lydien, ♭7 en mixolydien ; par rapport à l’éolien : 6 en dorien, ♭2 en phrygien, ♭2 et ♭5 en locrien", () => {
    const changes = Object.fromEntries(rows().map((r) => [r.id, r.cells.filter((c) => c?.changed).map((c) => c!.label)]));
    expect(changes).toEqual({ major: [], lydian: ["♯4"], mixolydian: ["♭7"], minor: [], dorian: ["6"], phrygian: ["♭2"], locrian: ["♭2", "♭5"] });
  });

  it("12 colonnes, une par case : 7 notes par mode, la tonique en premier", () => {
    rows().forEach((r) => {
      expect(r.cells).toHaveLength(12);
      expect(r.cells.filter(Boolean)).toHaveLength(7);
      expect(r.cells[0]?.label).toBe("1");
    });
  });

  it("les écarts en cases, d’une note à la suivante, font une octave", () => {
    const steps = Object.fromEntries(rows().map((r) => [r.id, r.steps.join("")]));
    expect(steps).toEqual({ major: "2212221", lydian: "2221221", mixolydian: "2212212", minor: "2122122", dorian: "2122212", phrygian: "1222122", locrian: "1221222" });
    rows().forEach((r) => expect(r.steps.reduce((a, b) => a + b, 0)).toBe(12));
  });
});
