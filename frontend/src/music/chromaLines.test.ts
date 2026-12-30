// Explorer › Chromatismes, Notes d’approche, Enclosures (FS-95, FS-94) : la gamme, puis la même phrase qui finit par la figure.
import { CHROMA_CARDS, lineOf, moves, noteAt, soundOf, type ChromaExample } from "./chromaLines";
import { TUNING, pcOf } from "./theory";

const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const all = Object.values(CHROMA_CARDS).flatMap((c) => c.examples);
const card = (id: keyof typeof CHROMA_CARDS) => CHROMA_CARDS[id].examples;
const get = (c: keyof typeof CHROMA_CARDS, id: string) => card(c).find((x) => x.id === id)!;
const figure = (x: ChromaExample) => lineOf(x).filter((n) => n.role === "figure").map((n) => n.name).join(" ");
const target = (x: ChromaExample) => lineOf(x).filter((n) => n.role === "target").map((n) => n.name).join(" ");

test("chaque carte commence par la gamme seule : que des notes de C majeur, de voisine en voisine, jusqu’à la cible sur le temps", () => {
  Object.values(CHROMA_CARDS).forEach(({ examples }) => {
    const plain = lineOf(examples[0]);
    expect(examples[0].id).toBe("plain");
    expect(plain).toHaveLength(17); // deux mesures de croches, la cible sur le premier temps de la troisième
    plain.forEach((n) => expect(C_MAJOR).toContain(pcOf(n.midi)));
    plain.slice(1).forEach((n, i) => expect(Math.abs(n.midi - plain[i].midi)).toBeLessThanOrEqual(2));
  });
});

test("sauf la gamme bebop, chaque phrase monte la même gamme et finit sur la même cible que la gamme seule", () => {
  Object.values(CHROMA_CARDS).forEach(({ examples }) => {
    const plain = lineOf(examples[0]);
    examples.filter((x) => x.id !== "bebop").forEach((x) => {
      const l = lineOf(x);
      expect(l.slice(0, 8).map((n) => n.name)).toEqual(plain.slice(0, 8).map((n) => n.name));
      expect(l[l.length - 1].midi).toBe(plain[16].midi);
      expect(l[l.length - 1].role).toBe("target");
    });
  });
});

test("la cible tombe sur le temps ; l’appoggiature met la note étrangère sur le temps, la cible juste après", () => {
  all.filter((x) => x.id !== "appoggiatura").forEach((x) => expect(lineOf(x)).toHaveLength(17));
  const l = lineOf(get("approach", "appoggiatura"));
  expect(l).toHaveLength(18);
  expect([l[16].name, l[17].name]).toEqual(["A♭", "G"]);
});

test("Chromatismes : D♯ entre D et E, E D♯ E, et la gamme bebop de C7", () => {
  expect(figure(get("chromatic", "passing"))).toBe("D♯");
  expect(lineOf(get("chromatic", "passing")).slice(-3).map((n) => n.name)).toEqual(["D", "D♯", "E"]);
  expect(lineOf(get("chromatic", "neighbor")).slice(-3).map((n) => n.name)).toEqual(["E", "D♯", "E"]);
  const bebop = lineOf(get("chromatic", "bebop"));
  expect(bebop.slice(0, 9).map((n) => n.name).join(" ")).toBe("C B B♭ A G F E D C");
  expect([0, 2, 4, 6].map((i) => bebop[i].name)).toEqual(["C", "B♭", "G", "E"]); // les notes de C7 sur les temps
});

test("Notes d’approche vers G : diatonique, chromatique, double", () => {
  expect(card("approach").map((x) => [x.id, figure(x)])).toEqual([
    ["plain", ""],
    ["diatonic", "A"],
    ["below", "F♯"],
    ["above", "A♭"],
    ["double", "F F♯"],
    ["appoggiatura", "A♭"],
  ]);
  card("approach").forEach((x) => expect(target(x)).toBe("G"));
});

test("Enclosures vers G : une note au-dessus et une au-dessous, toujours", () => {
  expect(card("enclosure").map((x) => [x.id, figure(x)])).toEqual([
    ["plain", ""],
    ["diatonic", "A F"],
    ["mixed", "A F♯"],
    ["chromatic", "A♭ F♯"],
    ["reversed", "F♯ A"],
    ["extended", "A A♭ F♯"],
  ]);
  card("enclosure").slice(1).forEach((x) => {
    const l = lineOf(x);
    const g = l[16].midi;
    const f = l.filter((n) => n.role === "figure").map((n) => n.midi);
    expect(f.some((m) => m > g) && f.some((m) => m < g)).toBe(true);
    expect(f.every((m) => Math.abs(m - g) <= 2)).toBe(true);
  });
});

test("toutes les phrases tiennent sous la main, cases 1 à 7, et ne répètent jamais une note", () => {
  all.forEach((x) => {
    const l = lineOf(x);
    l.forEach((n, i) => {
      expect(TUNING[n.string] + n.fret).toBe(n.midi);
      expect(n.fret).toBeGreaterThanOrEqual(1);
      expect(n.fret).toBeLessThanOrEqual(7);
      if (i) {
        expect(n.midi).not.toBe(l[i - 1].midi);
        expect(Math.abs(n.midi - l[i - 1].midi)).toBeLessThanOrEqual(5); // jamais plus qu’une quarte
      }
    });
  });
});

test("le rythme : croches égales, ou « long-court » quand l’accompagnement swingue ; la cible tient jusqu’à la fin de sa mesure", () => {
  const l = lineOf(get("approach", "below"));
  expect(soundOf(l, 0.5).slice(0, 4).map((s) => s.beat)).toEqual([0, 0.5, 1, 1.5]);
  const swung = soundOf(l, 2 / 3);
  expect(swung[1].beat).toBeCloseTo(0.667, 2);
  expect(swung[2].beat).toBe(1);
  expect(swung[16]).toMatchObject({ beat: 8, beats: 4 });
  const late = soundOf(lineOf(get("approach", "appoggiatura")), 0.5);
  expect(late[17].beat + late[17].beats).toBe(12);
});

test("la note allumée : l’appli l’affiche un peu en avance, y compris la première après le décompte et au retour de la boucle", () => {
  const notes = soundOf(lineOf(get("approach", "below")), 0.5);
  const lead = 0.2; // en temps
  expect(noteAt(notes, 0.5 - lead + lead, true)).toBe(1);
  expect(noteAt(notes, 0.35 + lead, true)).toBe(1);
  expect(noteAt(notes, -0.1 + lead, true)).toBe(0);
  expect(noteAt(notes, 13, true)).toBeNull();
  expect(noteAt(notes, 15.9 + lead, true)).toBe(0);
  expect(noteAt(notes, 15.9 + lead, false)).toBeNull();
});

test("les flèches suivent la figure jusqu’à la cible ; aucune sur la gamme seule", () => {
  const read = (c: keyof typeof CHROMA_CARDS, id: string) => moves(lineOf(get(c, id)), c === "chromatic").map((m) => `${m.from.name}→${m.to.name}`).join(" ");
  expect(read("approach", "plain")).toBe("");
  expect(read("chromatic", "passing")).toBe("D→D♯ D♯→E");
  expect(read("chromatic", "neighbor")).toBe("E→D♯ D♯→E");
  expect(read("chromatic", "bebop")).toBe("C→B B→B♭");
  expect(read("approach", "double")).toBe("F→F♯ F♯→G");
  expect(read("enclosure", "extended")).toBe("A→A♭ A♭→F♯ F♯→G");
});

test("la figure reste sur la corde de sa cible : une enclosure l’entoure pour de vrai, une case de chaque côté ou plus", () => {
  all.forEach((x) => {
    const l = lineOf(x);
    const goal = l[l.length - 1];
    l.filter((n) => n.role === "figure").forEach((n) => expect([x.id, n.string]).toEqual([x.id, goal.string]));
  });
  const d = moves(lineOf(get("chromatic", "passing")), true);
  expect([d[0].from.fret, d[0].to.fret, d[1].to.fret]).toEqual([5, 6, 7]); // case par case
});
