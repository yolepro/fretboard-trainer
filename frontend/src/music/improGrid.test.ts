// L'écran Impro en mode expert : la grille comme dans un Real Book (4 mesures par ligne) et sa bande en paysage.
import { barState, gridBars, gridRows, portraitRowH, repeatBars, stripWindow } from "@/src/music/improGrid";
import { barsOf, improProgById } from "@/src/music/improProgs";

describe("La grille, mesure par mesure", () => {
  test("une demi-mesure partage sa case avec l’accord suivant (blues : I7 IV7 | I7 V7 dans les 2 dernières)", () => {
    const bars = gridBars(barsOf(improProgById("blues")));
    expect(bars).toHaveLength(12);
    expect(bars[10]).toEqual({ chords: [10, 11] });
    expect(bars[11]).toEqual({ chords: [12, 13] });
    expect(bars[0]).toEqual({ chords: [0] });
  });

  test("un accord de 2 mesures prend 2 cases (la seconde le prolonge)", () => {
    expect(gridBars([2, 1])).toEqual([{ chords: [0] }, { chords: [0], cont: true }, { chords: [1] }]);
  });

  test("4 mesures par ligne, et la section (A, B…) en tête de la ligne où elle commence", () => {
    const rows = gridRows(16, 4, [["A", 0], ["B", 8]]);
    expect(rows.map((r) => r.sec ?? "")).toEqual(["A", "", "B", ""]);
    expect(rows[1].bars).toEqual([4, 5, 6, 7]);
    expect(gridRows(6, 4).map((r) => r.bars)).toEqual([[0, 1, 2, 3], [4, 5]]);
  });

  test("la mesure jouée, la suivante (pointillés), les passées et celles à venir — la suivante d’une boucle revient au début", () => {
    expect([0, 1, 2, 3].map((b) => barState(b, 1, 4, true))).toEqual(["past", "cur", "next", "todo"]);
    expect([0, 1, 2, 3].map((b) => barState(b, 3, 4, true))).toEqual(["next", "past", "past", "cur"]);
    expect(barState(0, 3, 4, false)).toBe("past"); // sans boucle : rien après la fin
  });
});

describe("La bande des accords en paysage", () => {
  test("2 mesures avant la mesure jouée, puis la suite ; en boucle, la grille reprend au début", () => {
    expect(stripWindow(16, 5, 2, 8, true)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    expect(stripWindow(16, 14, 2, 6, true)).toEqual([12, 13, 14, 15, 0, 1]);
    expect(stripWindow(16, 0, 2, 4, true)).toEqual([14, 15, 0, 1]);
  });
  test("sans boucle, la bande s’arrête aux bords de la grille", () => {
    expect(stripWindow(16, 0, 2, 4, false)).toEqual([0, 1, 2, 3]);
    expect(stripWindow(16, 15, 2, 4, false)).toEqual([12, 13, 14, 15]);
  });
  test("une grille plus courte que la bande : toutes ses mesures, une fois", () => {
    expect(stripWindow(3, 1, 2, 8, true)).toEqual([0, 1, 2]);
  });
});

describe("Blue Bossa (Grilles › Standards)", () => {
  test("16 mesures en C mineur : Cm7 · Fm7 · Dø G7 · Cm7 · E♭m7 A♭7 · D♭∆7 · Dø G7 · Cm7, et Dø G7 en demi-mesures pour relancer", () => {
    const p = improProgById("bluebossa");
    expect(p.minor).toBe(true);
    expect(gridBars(barsOf(p))).toHaveLength(16);
    // en E♭ majeur (relatif de C mineur) : C = 9, F = 2, D = 11, G = 4, E♭ = 0, A♭ = 5, D♭ = 10
    expect(p.steps.map((s) => [s[0], s[2]])).toEqual([
      [9, "m7"], [9, "m7"], [2, "m7"], [2, "m7"], [11, "ø"], [4, "7"], [9, "m7"], [9, "m7"],
      [0, "m7"], [5, "7"], [10, "∆7"], [10, "∆7"], [11, "ø"], [4, "7"], [9, "m7"], [11, "ø"], [4, "7"],
    ]);
    expect(barsOf(p).slice(-2)).toEqual([0.5, 0.5]);
  });
});

describe("La hauteur du manche en portrait : la place que la grille laisse", () => {
  // iPhone 14 : 844 pt de haut, 47 + 34 de zones sûres
  test("Blue Bossa (4 lignes) : le manche prend la place libre, jusqu’à 32 par corde", () => {
    expect(portraitRowH(844, 81, 4)).toBe(32);
  });
  test("une grille de 32 mesures (8 lignes) : le manche se réduit, jamais sous 20", () => {
    const h = portraitRowH(844, 81, 8);
    expect(h).toBeGreaterThanOrEqual(20);
    expect(h).toBeLessThan(32);
    expect(portraitRowH(600, 40, 8)).toBe(20);
  });
  test("une cadence (1 ligne) sur un petit écran : la place libre, au plus 32", () => {
    expect(portraitRowH(667, 20, 1)).toBe(32);
  });
});

describe("Les standards (Grilles › Standards de jazz)", () => {
  const names = (id: string, key: number) => {
    const p = improProgById(id);
    const NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
    return p.steps.map((s) => NAMES[(key + s[0]) % 12] + s[2]);
  };
  const shape = (id: string) => {
    const p = improProgById(id);
    return { bars: gridBars(barsOf(p)).length, sections: (p.sections ?? []).map(([n, at]) => `${n}${at}`) };
  };

  test("Autumn Leaves en Gm (B♭ majeur) : 32 mesures AABC ; A = Cm7 F7 B♭∆7 E♭∆7 Aø D7 Gm6 Gm6", () => {
    expect(shape("autumn")).toEqual({ bars: 32, sections: ["A0", "A8", "B16", "C24"] });
    expect(improProgById("autumn").minor).toBe(true);
    expect(names("autumn", 10).slice(0, 8)).toEqual(["Cm7", "F7", "B♭∆7", "E♭∆7", "Aø", "D7", "Gm6", "Gm6"]);
    expect(names("autumn", 10).slice(16, 20)).toEqual(["Aø", "D7", "Gm6", "Gm6"]);
    // la fin : Aø D7 | Gm7 G♭7 | Fm7 E7 | E♭∆7 | Aø D7 | Gm6 | Gm6
    expect(names("autumn", 10).slice(-11)).toEqual(["Aø", "D7", "Gm7", "G♭7", "Fm7", "E7", "E♭∆7", "Aø", "D7", "Gm6", "Gm6"]);
  });

  test("Satin Doll en C : 32 mesures AABA, des II–V à la demi-mesure ; A finit sur A♭m7 D♭7 | C∆7", () => {
    expect(shape("satindoll")).toEqual({ bars: 32, sections: ["A0", "A8", "B16", "A24"] });
    expect(names("satindoll", 0).slice(0, 13)).toEqual(["Dm7", "G7", "Dm7", "G7", "Em7", "A7", "Em7", "A7", "Am7", "D7", "A♭m7", "D♭7", "C∆7"]);
    // le pont : Gm7 C7 | Gm7 C7 | F∆7 | F∆7 | Am7 D7 | Am7 D7 | Dm7 G7 | Dm7 G7
    expect(names("satindoll", 0).slice(28, 42)).toEqual(["Gm7", "C7", "Gm7", "C7", "F∆7", "F∆7", "Am7", "D7", "Am7", "D7", "Dm7", "G7", "Dm7", "G7"]);
  });

  test("All of Me en C : 32 mesures ABAC ; C6 E7 A7 Dm7… et la fin F6 Fm6 (la Christophe) Em7 E♭°7 Dm7 G7 C6", () => {
    expect(shape("allofme")).toEqual({ bars: 32, sections: ["A0", "B8", "A16", "C24"] });
    expect(names("allofme", 0).slice(0, 8)).toEqual(["C6", "C6", "E7", "E7", "A7", "A7", "Dm7", "Dm7"]);
    expect(names("allofme", 0).slice(24)).toEqual(["F6", "Fm6", "Em7", "E♭°7", "Dm7", "G7", "C6", "Dm7", "G7"]);
  });

  test("Blues mineur en Cm (E♭ majeur) : 12 mesures — Cm7 ×4, Fm7 ×2, Cm7 ×2, A♭7 G7 Cm7, Dø G7", () => {
    expect(shape("bluesmin").bars).toBe(12);
    expect(improProgById("bluesmin").minor).toBe(true);
    expect(names("bluesmin", 3)).toEqual(["Cm7", "Cm7", "Cm7", "Cm7", "Fm7", "Fm7", "Cm7", "Cm7", "A♭7", "G7", "Cm7", "Dø", "G7"]);
  });
});

describe("Le « % » : la mesure qui reprend l’accord de la précédente", () => {
  test("Blue Bossa : Cm7 | % | Fm7 | % | Dø | G7 | Cm7 | % — et D♭∆7 | % dans le B", () => {
    const p = improProgById("bluebossa");
    const bars = gridBars(barsOf(p));
    const rep = repeatBars(bars, p.steps, p.sections);
    expect([...rep].sort((a, b) => a - b)).toEqual([1, 3, 7, 11]);
  });

  test("une section qui commence récrit son accord (Autumn Leaves : Gm6 | % en fin de A, puis le A suivant repart sur Cm7)", () => {
    const p = improProgById("autumn");
    const rep = repeatBars(gridBars(barsOf(p)), p.steps, p.sections);
    expect(rep.has(7)).toBe(true); // Gm6 | %
    expect(rep.has(19)).toBe(true); // B : Aø D7 Gm6 %
    expect(rep.has(31)).toBe(true);
  });

  test("une demi-mesure n’est jamais un « % », ni la mesure qui la suit si l’accord change", () => {
    const p = improProgById("satindoll");
    const bars = gridBars(barsOf(p));
    const rep = repeatBars(bars, p.steps, p.sections);
    expect(rep.has(1)).toBe(false); // Dm7 G7 | Dm7 G7 : deux demi-mesures, réécrites
    expect(rep.has(7)).toBe(true); // C∆7 | %
  });

  test("un accord de 2 mesures : sa seconde mesure est un « % »", () => {
    const steps = [[0, "", "∆7", "I", 2], [7, "", "7", "V"]] as never;
    expect([...repeatBars(gridBars([2, 1]), steps)]).toEqual([1]);
  });
});
