// « Reprendre » sur l'Accueil : les exercices ouverts en dernier, dont ceux de l'onglet Improviser (FS-87).
import { liveRecent, okRecent, tabLabel } from "@/src/recent";

describe("Reprendre — l’onglet Improviser (FS-87)", () => {
  test("une famille d’Improviser ouverte se reprend depuis l’Accueil", () => {
    const r = { tab: "improviser" as const, id: "grid", name: "Grilles" };
    expect(okRecent([r])).toBe(true);
    expect(liveRecent([r])).toEqual([r]);
    expect(tabLabel("improviser")).toBe("Improviser");
  });

  test("l’ancienne carte « Impro sur une cadence » de S’exercer rouvre Improviser › Sur une cadence", () => {
    const old = { tab: "doigte" as const, id: "impro", name: "Impro sur une cadence" };
    expect(liveRecent([old, { tab: "manche", id: "caged", name: "CAGED" }])).toEqual([
      { tab: "improviser", id: "cadence", name: "Sur une cadence" },
      { tab: "manche", id: "caged", name: "CAGED" },
    ]);
  });

  test("les anciennes cartes de tierces rouvrent Gamme par intervalles, une seule fois dans la liste", () => {
    const list = [
      { tab: "doigte" as const, id: "thirds", name: "Gamme par tierces" },
      { tab: "doigte" as const, id: "scale-intervals", name: "Gamme par intervalles" },
      { tab: "doigte" as const, id: "thirds-h", name: "Gamme par tierces horizontales" },
    ];
    expect(liveRecent(list)).toEqual([
      { tab: "doigte", id: "scale-intervals", name: "Gamme par intervalles" },
      { tab: "doigte", id: "intervals-h", name: "Gamme par intervalles horizontale" },
    ]);
  });

  test("Explorer et S’exercer gardent leur nom", () => {
    expect(tabLabel("manche")).toBe("Explorer");
    expect(tabLabel("doigte")).toBe("S’exercer");
  });

  it("Explorer › Shell voicings n’existe plus (1.162) : « Reprendre » ouvre Accords à 4 sons, une seule fois ; l’exercice du même nom reste", () => {
    const four = { tab: "manche" as const, id: "four", name: "Accords à 4 sons" };
    expect(liveRecent([{ tab: "manche", id: "shells", name: "Shell voicings" }, four])).toEqual([four]);
    const exercise = { tab: "doigte" as const, id: "shells", name: "Shell voicings" };
    expect(liveRecent([exercise])).toEqual([exercise]);
  });
});
