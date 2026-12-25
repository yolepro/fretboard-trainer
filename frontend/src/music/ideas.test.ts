// Improviser › « Une idée » : une consigne de jeu à la fois, tirée au hasard, sans note ni score (FS-103).
import { IDEAS, ideasFor, nextIdea, type IdeaContext } from "@/src/music/ideas";
import { hasEnglish } from "@/src/i18n";

const CONTEXTS: IdeaContext[] = [0, 1, 2].flatMap((strings) => [true, false].map((modal) => ({ strings: strings as 0 | 1 | 2, modal })));

describe("Une idée", () => {
  test("sur une seule corde, jamais « les deux cordes ensemble » ni un saut de sixte ; « un seul doigt » seulement là", () => {
    const ids = (c: IdeaContext) => ideasFor(c).map((i) => i.id);
    expect(ids({ strings: 1, modal: true })).toContain("one-finger");
    expect(ids({ strings: 1, modal: true })).not.toContain("both-strings");
    expect(ids({ strings: 1, modal: true })).not.toContain("sixth");
    expect(ids({ strings: 2, modal: true })).toContain("both-strings");
    expect(ids({ strings: 0, modal: true })).not.toContain("both-strings");
  });

  test("la note de caractère n’est proposée que dans un mode", () => {
    for (const c of CONTEXTS) expect(ideasFor(c).some((i) => i.id === "colour")).toBe(c.modal);
  });

  test("dans chaque situation : toutes les idées passent une fois avant qu’une seule revienne, et jamais deux fois de suite", () => {
    for (const c of CONTEXTS)
      for (const r of [0, 0.37, 0.999]) {
        const count = ideasFor(c).length;
        expect(count).toBeGreaterThanOrEqual(10);
        let seen: string[] = [];
        for (let k = 0; k < count * 3; k++) {
          const before = seen[seen.length - 1];
          seen = nextIdea(c, seen, () => r);
          expect(seen[seen.length - 1]).not.toBe(before);
          if (k === count - 1) expect(new Set(seen).size).toBe(count);
        }
      }
  });

  test("changer de situation en route : l’idée tirée convient toujours", () => {
    let seen: string[] = [];
    for (let k = 0; k < 60; k++) {
      const c = CONTEXTS[k % CONTEXTS.length];
      seen = nextIdea(c, seen, () => (k * 0.37) % 1);
      expect(ideasFor(c).map((i) => i.id)).toContain(seen[seen.length - 1]);
    }
  });

  test("chaque idée est courte et traduite", () => {
    expect(new Set(IDEAS.map((i) => i.id)).size).toBe(IDEAS.length);
    for (const i of IDEAS) {
      expect(i.text.length).toBeLessThanOrEqual(95);
      expect(hasEnglish(i.text)).toBe(true);
    }
  });
});
