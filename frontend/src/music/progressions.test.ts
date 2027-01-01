// FS-87 : progressions d'accords et cadences — le catalogue, rangé en 4 familles.
import { ALL_PROGRESSIONS, FAMILIES, PROGRESSION_GROUPS, progressionById, progressionChords, progressionKeyLabel, type Progression } from "@/src/music/progressions";

const ids = (fam: string) => PROGRESSION_GROUPS.filter((g) => g.family === fam).flatMap((g) => g.items.map((p) => p.id));
const lastRoman = (p: Progression) => p.steps[p.steps.length - 1][3];

describe("Le catalogue en 4 familles", () => {
  test("cadences, progressions tonales, progressions modales, grilles — dans cet ordre", () => {
    expect(FAMILIES.map((f) => f.id)).toEqual(["cadence", "tonal", "modal", "grid"]);
  });

  test("chaque progression appartient à une famille, et une seule fois", () => {
    const all = PROGRESSION_GROUPS.flatMap((g) => g.items.map((p) => p.id));
    expect(new Set(all).size).toBe(all.length);
    expect(PROGRESSION_GROUPS.every((g) => FAMILIES.some((f) => f.id === g.family))).toBe(true);
  });

  test("les identifiants déjà enregistrés dans les réglages existent toujours", () => {
    for (const id of ["rock", "pop4", "fifties", "popmin", "251", "turn", "cycle", "andalusian", "natmin", "251min", "dorian-i-iii", "sowhat", "aeolian", "mixolydian", "lydian", "phrygian", "blues"])
      expect(progressionById(id).id).toBe(id);
  });

  test("les cadences : parfaite, plagale, plagale mineure, II–V–I, II–V–I mineur, demi-cadence, rompue, tierce picarde, backdoor, Anatole, Christophe", () => {
    expect(ids("cadence")).toEqual(["perfect", "plagal", "plagalmin", "251", "251min", "half", "deceptive", "picardy", "backdoor", "anatole", "christophe"]);
  });

  test("Anatole et Christophe : le groupe Jazz manouche", () => {
    expect(PROGRESSION_GROUPS.find((g) => g.id === "manouche")!.items.map((p) => p.id)).toEqual(["anatole", "christophe"]);
  });

  test("les progressions tonales gardent la cadence andalouse (elle finit sur V : elle ne conclut pas)", () => {
    expect(ids("tonal")).toEqual(["rock", "pop4", "fifties", "popmin", "turn", "cycle", "andalusian", "natmin"]);
    expect(lastRoman(progressionById("andalusian"))).toBe("V");
  });

  test("les vamps modaux et les grilles", () => {
    expect(ids("modal")).toEqual(["dorian-i-iii", "sowhat", "aeolian", "mixolydian", "lydian", "phrygian"]);
    expect(ids("grid")).toEqual(["blues"]);
    expect(ALL_PROGRESSIONS.filter((p) => p.modal).map((p) => p.id)).toEqual(ids("modal"));
  });
});

describe("Ce que fait chaque cadence", () => {
  test.each([
    ["perfect", ["V7", "I"]],
    ["plagal", ["IV", "I"]],
    ["plagalmin", ["iv", "I"]],
    ["251", ["ii", "V", "I"]],
    ["251min", ["iiø", "V", "i"]],
    ["half", ["I", "V"]],
    ["deceptive", ["V7", "vi"]],
    ["picardy", ["i", "iv", "V7", "I"]],
    ["backdoor", ["iv", "♭VII7", "I"]],
    ["anatole", ["VI7", "II7", "V7", "I"]],
    ["christophe", ["I", "IV", "iv", "I"]],
  ])("%s : %j", (id, romans) => {
    expect(progressionById(id).steps.map((s) => s[3])).toEqual(romans);
  });

  test("les cadences qui concluent finissent sur la tonique, la demi-cadence sur V, la rompue sur vi", () => {
    const conclude = PROGRESSION_GROUPS.find((g) => g.id === "conclude")!.items;
    conclude.forEach((p) => expect(["I", "i"]).toContain(lastRoman(p)));
    expect(lastRoman(progressionById("half"))).toBe("V");
    expect(lastRoman(progressionById("deceptive"))).toBe("vi");
  });

  test.each([...Array(12).keys()])("en %s : les accords sonnent juste (C : G7 → C, F → C, Fm → C, B♭7 → C, Am… A)", (key) => {
    const name = (id: string, style: "simple" | "four" = "four") => progressionChords(progressionById(id), key, style).map((c) => [c.root, c.quality]);
    const pc = (s: number) => (key + s) % 12;
    expect(name("perfect")).toEqual([[pc(7), "7"], [pc(0), "∆7"]]);
    expect(name("plagal", "simple")).toEqual([[pc(5), ""], [pc(0), ""]]);
    expect(name("plagalmin", "simple")).toEqual([[pc(5), "m"], [pc(0), ""]]);
    expect(name("deceptive")).toEqual([[pc(7), "7"], [pc(9), "m7"]]);
    expect(name("half", "simple")).toEqual([[pc(0), ""], [pc(7), ""]]);
    expect(name("backdoor")).toEqual([[pc(5), "m7"], [pc(10), "7"], [pc(0), "∆7"]]);
    // Anatole : A7 → D7 → G7 → C (une chaîne de dominantes) ; Christophe : C → F → Fm → C
    expect(name("anatole")).toEqual([[pc(9), "7"], [pc(2), "7"], [pc(7), "7"], [pc(0), "∆7"]]);
    expect(name("christophe", "simple")).toEqual([[pc(0), ""], [pc(5), ""], [pc(5), "m"], [pc(0), ""]]);
    // tierce picarde : en la mineur (relatif de C), A mineur … E7 → A majeur
    expect(name("picardy", "simple")).toEqual([[pc(9), "m"], [pc(2), "m"], [pc(4), ""], [pc(9), ""]]);
    expect(progressionById("picardy").minor).toBe(true);
  });
});

describe("Le swing pour les progressions de jazz (Explorer choisit la rythmique)", () => {
  test("II–V–I, II–V–I mineur, backdoor, Anatole, Christophe, turnaround, cycle des quintes : Jazz ; les autres : Rock", () => {
    expect(ALL_PROGRESSIONS.filter((p) => p.jazz).map((p) => p.id).sort()).toEqual(["251", "251min", "anatole", "backdoor", "christophe", "cycle", "turn"].sort());
  });
});

describe("Le bouton de tonalité d’une progression", () => {
  const NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
  const nameOf = (pc: number) => NAMES[((pc % 12) + 12) % 12];
  const fr = (s: string, v?: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v?.[k]));
  const label = (id: string, key: number) => progressionKeyLabel(progressionById(id), key, nameOf, fr);

  test("une progression majeure : la tonique seule, sans « majeur » (C, pas « C majeur »)", () => {
    expect(label("pop4", 0)).toBe("C");
    expect(label("perfect", 7)).toBe("G");
  });
  test("une progression mineure : la tonalité et son relatif (C · en Am)", () => {
    expect(label("natmin", 0)).toBe("C · en Am");
    expect(label("picardy", 7)).toBe("G · en Em");
  });
  test("un vamp modal : le mode joué (A dorien pour Am7 – D7 en C)", () => {
    expect(label("dorian-i-iii", 0)).toBe("A dorien");
  });
});

test("cycle des quintes : les 7 accords de la tonalité, chacun une quinte plus bas que le précédent, et retour au I", () => {
  const cycle = progressionById("cycle");
  expect(cycle.steps.map((s) => s[3])).toEqual(["I", "IV", "vii", "iii", "vi", "ii", "V", "I"]); // en C : C F Bø Em Am Dm G7 C
  cycle.steps.slice(1).forEach((s, i) => {
    const down = (cycle.steps[i][0] - s[0] + 12) % 12;
    expect(down).toBe(i === 1 ? 6 : 7); // IV → vii : la quinte diminuée, seule de la gamme
  });
});
