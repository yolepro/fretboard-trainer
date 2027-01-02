// Impro : les progressions proposées, dont les deux grilles de blues qui changent d'accord à la demi-mesure (FS-86).
import { guideProgression } from "@/src/music/guides";
import { improChords } from "@/src/music/impro";
import { IMPRO_GROUPS, barsOf, grooveForBars, groovesForBars, improFamilyGroups, improProgById, improProgIn, improProgKey, isOneMode } from "@/src/music/improProgs";
import { FAMILIES, PROGRESSION_GROUPS, type Family } from "@/src/music/progressions";

/** The grid of a progression, bar by bar, as a musician writes it: « I7 IV7 » for a bar split in two. */
function grid(id: string): string[] {
  const p = improProgById(id);
  const lens = barsOf(p);
  const bars: string[] = [];
  let acc = 0;
  let cur: string[] = [];
  p.steps.forEach((s, i) => {
    cur.push(s[3]);
    acc += lens[i];
    if (Math.abs(acc - Math.round(acc)) < 1e-9) {
      bars.push(cur.join(" "));
      cur = [];
    }
  });
  return bars;
}

describe("Blues 12 mesures (FS-86) : la grille avec le quick change et le turnaround à la demi-mesure", () => {
  test("12 mesures : I7 | IV7 | I7 | I7 | IV7 | IV7 | I7 | I7 | V7 | IV7 | I7 IV7 | I7 V7", () => {
    expect(grid("blues")).toEqual(["I7", "IV7", "I7", "I7", "IV7", "IV7", "I7", "I7", "V7", "IV7", "I7 IV7", "I7 V7"]);
  });

  test("les accords des deux dernières mesures durent une demi-mesure, les autres une mesure", () => {
    expect(barsOf(improProgById("blues"))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5]);
  });
});

describe("Blues jazz (FS-86) : les II–V du bebop à la demi-mesure", () => {
  test("12 mesures : I7 | IV7 | I7 | Vm7 I7 | IV7 | IV7 | I7 | VI7 | IIm7 | V7 | I7 VI7 | IIm7 V7", () => {
    expect(grid("bluesjazz")).toEqual(["I7", "IV7", "I7", "Vm7 I7", "IV7", "IV7", "I7", "VI7", "IIm7", "V7", "I7 VI7", "IIm7 V7"]);
  });

  test.each([...Array(12).keys()])("tonalité %s : les accords et leurs gammes (VI7 → IIm7 en mixolydien ♭9 ♭13, Vm7 en dorien, IIm7 en dorien)", (key) => {
    const chords = improChords(improProgById("bluesjazz"), key);
    const byRoman = (r: string) => chords[improProgById("bluesjazz").steps.findIndex((s) => s[3] === r)];
    expect(byRoman("VI7").root).toBe((key + 9) % 12);
    expect(byRoman("VI7").scale.name).toBe("Mixolydien ♭9 ♭13"); // il résout sur IIm7, une quarte plus haut
    expect(byRoman("Vm7").quality).toBe("m7");
    expect(byRoman("Vm7").scale.name).toBe("Dorien");
    expect(byRoman("IIm7").scale.name).toBe("Dorien");
    expect(chords.every((c) => c.scale.pcs.length === 7)).toBe(true);
  });

  test("la gamme parente reste la gamme blues", () => {
    expect(improChords(improProgById("bluesjazz"), 0)[0].parent.name).toBe(improChords(improProgById("blues"), 0)[0].parent.name);
  });
});

describe("Un accord tenu deux mesures garde la même gamme (1.184.2)", () => {
  test("All of Me, mesures 5 et 6 : A7 | A7 | Dm7, mixolydien ♭9 ♭13 sur les deux mesures", () => {
    const chords = improChords(improProgById("allofme"), 0);
    expect(chords.slice(4, 7).map((c) => `${c.root} ${c.quality}`)).toEqual(["9 7", "9 7", "2 m7"]);
    expect(chords.slice(4, 6).map((c) => c.scale.name)).toEqual(["Mixolydien ♭9 ♭13", "Mixolydien ♭9 ♭13"]);
    expect(chords.slice(2, 4).map((c) => c.scale.name)).toEqual(["Mixolydien", "Mixolydien"]); // E7 → A7 : pas vers un accord mineur
  });

  test("toutes les progressions, 12 tonalités : deux fois le même accord de suite, une seule gamme", () => {
    for (const p of IMPRO_GROUPS.flatMap((g) => g.items).filter((x) => !x.modal))
      for (let key = 0; key < 12; key++)
        improChords(p, key).forEach((c, i, all) => {
          const next = all[i + 1];
          if (next && next.root === c.root && next.quality === c.quality) expect([p.id, key, i, next.scale.name]).toEqual([p.id, key, i, c.scale.name]);
        });
  });
});

describe("Les autres progressions d'Impro ne changent pas", () => {
  test("une mesure par accord, comme dans Notes guides", () => {
    IMPRO_GROUPS.flatMap((g) => g.items)
      .filter((p) => !improFamilyGroups("grid").some((g) => g.items.includes(p))) // the grids of Impro: their own (FS-86, standards)
      .filter((p) => !isOneMode(p.id)) // « Un mode, un accord » : propre à Improviser (FS-103)
      .forEach((p) => {
        expect(p).toEqual(guideProgression(PROGRESSION_GROUPS.flatMap((g) => g.items).find((c) => c.id === p.id)!));
        expect(barsOf(p).every((l) => l === 1)).toBe(true);
      });
  });

  test("le groupe Blues propose les deux grilles", () => {
    expect(IMPRO_GROUPS.find((g) => g.id === "blues")!.items.map((p) => p.id)).toEqual(["blues", "bluesjazz"]);
  });
});

describe("Rythmiques avec des accords d'une demi-mesure", () => {
  test("la Valse n'est pas proposée (le partage d'une mesure de 3 temps n'est pas décidé)", () => {
    expect(groovesForBars(barsOf(improProgById("blues")))).not.toContain("valse");
    expect(groovesForBars(barsOf(improProgById("blues")))).toContain("jazz");
    expect(groovesForBars(barsOf(improProgById("251")))).toBeUndefined(); // toutes
  });

  test("une Valse choisie ailleurs se joue en Jazz sur ces grilles, et reste une Valse sur les autres", () => {
    expect(grooveForBars("valse", barsOf(improProgById("bluesjazz")))).toBe("jazz");
    expect(grooveForBars("bossa", barsOf(improProgById("bluesjazz")))).toBe("bossa");
    expect(grooveForBars("valse", barsOf(improProgById("251")))).toBe("valse");
  });
});

describe("Improviser : les 4 familles (FS-87)", () => {
  const idsOf = (f: Family) => improFamilyGroups(f).flatMap((g) => g.items.map((p) => p.id));

  test("Sur une cadence : les 11 cadences, rangées Conclure / Suspendre / Surprendre / Jazz manouche", () => {
    expect(improFamilyGroups("cadence").map((g) => g.id)).toEqual(["conclude", "suspend", "surprise", "manouche"]);
    expect(idsOf("cadence")).toEqual(["perfect", "plagal", "plagalmin", "251", "251min", "half", "deceptive", "picardy", "backdoor", "anatole", "christophe"]);
  });

  test("Grilles : le blues 12 mesures, le blues jazz, puis les standards", () => {
    expect(idsOf("grid")).toEqual(["blues", "bluesjazz", "autumn", "bluebossa", "satindoll", "allofme", "bluesmin"]);
  });

  test("chaque progression d’Impro est dans une famille, et une seule", () => {
    const all = FAMILIES.flatMap((f) => idsOf(f.id));
    expect(all.sort()).toEqual(IMPRO_GROUPS.flatMap((g) => g.items.map((p) => p.id)).sort());
  });

  test("la progression retenue reste celle de la famille ; sinon la première de la famille", () => {
    expect(improProgIn("grid", "bluesjazz").id).toBe("bluesjazz");
    expect(improProgIn("cadence", "bluesjazz").id).toBe("perfect");
    expect(improProgIn("tonal", "inconnue").id).toBe("rock");
    expect(improProgIn("modal", "sowhat").id).toBe("sowhat");
  });

  test("le choix est retenu par famille, sous la clé prog.<famille> (l’ancienne clé « prog » sert de départ)", () => {
    expect(improProgKey("cadence")).toBe("prog.cadence");
    expect(improProgIn("cadence", "251").id).toBe("251"); // ancien réglage : un II–V–I reste choisi
  });
});
