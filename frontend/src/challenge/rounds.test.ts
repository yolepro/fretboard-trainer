// Défis › Trouve sur le manche : ce que chaque manche demande.
import { DEFAULT_CHALLENGE, buildRound, chordPool, mistakesAllowed, nextSetting, scaleOf, type ChallengeOptions } from "@/src/challenge/rounds";
import { ALL_PROGRESSIONS } from "@/src/music/progressions";
import { pcOf, scaleBoxes } from "@/src/music/theory";

const KEYS = [...Array(12).keys()];
const opts = (o: Partial<ChallengeOptions>): ChallengeOptions => ({ ...DEFAULT_CHALLENGE, ...o });

describe("Trouve le degré", () => {
  test("les cibles sont exactement les notes du degré demandé dans la position, du grave à l'aigu", () => {
    for (const scaleId of ["major", "minor"])
      for (const k of KEYS)
        for (let position = 0; position < 5; position++)
          for (const deg of ["1", "3", "5", "7"]) {
            const r = buildRound("degree", opts({ scope: "position" }), { rootPc: k, position, scaleId, degrees: [deg] });
            const iv = scaleOf(scaleId).intervals.find((i) => String(i.num) === deg)!;
            const box = scaleBoxes(k, scaleOf(scaleId), true)[position];
            expect(r.targets.length).toBeGreaterThan(0);
            r.targets.forEach((t) => {
              expect(pcOf(t.midi - k)).toBe(iv.semi);
              expect(box.cells!.has(`${t.string}:${t.fret}`)).toBe(true);
            });
            r.targets.slice(1).forEach((t, i) => expect(t.midi).toBeGreaterThanOrEqual(r.targets[i].midi));
          }
  });

  test("quand la tonique n'est pas demandée, elle est montrée comme repère (sauf si on la cache)", () => {
    const shown = buildRound("degree", opts({ hideTonic: false }), { rootPc: 0, position: 0, scaleId: "major", degrees: ["3"] });
    expect(shown.tonics.length).toBeGreaterThan(0);
    shown.tonics.forEach((t) => expect(pcOf(t.midi)).toBe(0));
    expect(buildRound("degree", opts({ hideTonic: true }), { rootPc: 0, position: 0, scaleId: "major", degrees: ["3"] }).tonics).toEqual([]);
  });

  test("sur tout le manche : les 5 positions ensemble ; 3 erreurs permises dans une position, 5 sur le manche", () => {
    const r = buildRound("degree", opts({ scope: "neck" }), { rootPc: 0, position: 0, scaleId: "major", degrees: ["1"] });
    expect(r.max - r.min).toBeGreaterThanOrEqual(11);
    expect(mistakesAllowed("position")).toBe(3);
    expect(mistakesAllowed("neck")).toBe(5);
  });
});

describe("Trouve la gamme", () => {
  test("toutes les notes de la position sont à trouver", () => {
    for (const scaleId of ["major", "pentamin", "blues", "dorian"]) {
      const r = buildRound("scale", opts({ scope: "position" }), { rootPc: 7, position: 2, scaleId, degrees: [] });
      const box = scaleBoxes(7, scaleOf(scaleId), true)[2];
      expect(r.targets).toHaveLength(box.cells!.size);
    }
  });
});

describe("Trouve l'accord de la tonalité", () => {
  test("les cibles sont des notes de l'accord dans la position ; il faut en trouver une par degré de l'accord", () => {
    for (const k of KEYS)
      for (const style of ["triads", "four"] as const)
        for (const id of ALL_PROGRESSIONS.map((c) => c.id)) {
          const o = opts({ chordStyle: style, cadences: [id] });
          chordPool(o, k).forEach((_, step) => {
            const r = buildRound("chord", o, { rootPc: k, position: 1, scaleId: "major", degrees: [], chordStep: step });
            const pcs = chordPool(o, k)[step].chord.pcs;
            r.targets.forEach((t) => expect(pcs).toContain(pcOf(t.midi)));
            expect(r.need).toBe(new Set(r.targets.map((t) => t.label)).size);
            expect(r.need).toBeLessThanOrEqual(pcs.length);
          });
        }
  });

  test("débutant : la tonique de l'accord sur la corde de mi grave ou de la, cases 0 à 12 ; une seule suffit", () => {
    const o = opts({ chordStyle: "simple", cadences: ["251"] });
    const r = buildRound("chord", o, { rootPc: 0, position: 0, scaleId: "major", degrees: [], chordStep: 0 }); // Dm
    r.targets.forEach((t) => {
      expect([5, 4]).toContain(t.string);
      expect(pcOf(t.midi)).toBe(2);
      expect(t.fret).toBeLessThanOrEqual(12);
    });
    expect(r.need).toBe(1);
  });
});

describe("Tirage des manches", () => {
  test("jamais deux fois de suite la même tonalité, ni le même degré ; chaque degré sort une fois avant de revenir", () => {
    const o = opts({ randomKey: true, naturalKeys: false, degrees: ["1", "3", "5", "7"] });
    const bag: string[] = [];
    let prev = undefined as ReturnType<typeof nextSetting> | undefined;
    const seen: string[] = [];
    for (let i = 0; i < 200; i++) {
      const s = nextSetting("degree", o, i, prev, bag);
      if (prev) {
        expect(s.rootPc).not.toBe(prev.rootPc);
        expect(s.degrees[0]).not.toBe(prev.degrees[0]);
      }
      seen.push(s.degrees[0]);
      prev = s;
    }
    for (let i = 0; i + 4 <= 200; i += 4) expect(new Set(seen.slice(i, i + 4)).size).toBe(4);
  });

  test("positions dans l'ordre : 1, 2, 3, 4, 5, 1… à partir de la position de départ", () => {
    const o = opts({ position: -2 });
    expect([0, 1, 2, 3, 4, 5].map((i) => nextSetting("degree", o, i, undefined, [], 2).position)).toEqual([2, 3, 4, 0, 1, 2]);
  });

  test("tonalités naturelles : seulement C D E F G A B", () => {
    const o = opts({ randomKey: true, naturalKeys: true });
    for (let i = 0; i < 100; i++) expect([0, 2, 4, 5, 7, 9, 11]).toContain(nextSetting("degree", o, i).rootPc);
  });

  test("accords dans l'ordre des progressions : l'un après l'autre, puis on recommence", () => {
    const o = opts({ cadenceOrder: "order", cadences: ["251"] });
    expect([0, 1, 2, 3].map((i) => nextSetting("chord", o, i).chordStep)).toEqual([0, 1, 2, 0]);
  });
});

describe("Rejouer le même défi (FS-49)", () => {
  const { CUSTOM_GAMES, customOptions } = require("@/src/challenge/games") as typeof import("@/src/challenge/games");
  const game = (kind: "scale" | "chord" | "degree", o: ChallengeOptions, last?: ReturnType<typeof nextSetting>) => {
    const bag: string[] = [];
    const out: ReturnType<typeof nextSetting>[] = [];
    let prev = last;
    for (let i = 0; i < o.rounds; i++) out.push((prev = nextSetting(kind, o, i, prev, bag)));
    return out;
  };

  test("deux parties de suite, avec les mêmes réglages, ne commencent jamais par le même tirage", () => {
    for (const kind of ["scale", "chord", "degree"] as const)
      for (const g of CUSTOM_GAMES[kind]) {
        const o = customOptions(g);
        let before = game(kind, o);
        for (let i = 0; i < 300; i++) {
          const now = game(kind, o, before[before.length - 1]);
          const first = (s: (typeof now)[number]) => `${s.scaleId}|${s.degrees}|${s.chordStep}`;
          expect(first(now[0])).not.toBe(first(before[before.length - 1]));
          before = now;
        }
      }
  });

  test("Trouve l’accord : les accords sont mélangés au départ, à chaque niveau", () => {
    for (const g of CUSTOM_GAMES.chord) {
      const o = customOptions(g);
      expect(o.cadenceOrder).toBe("mix");
      expect(new Set(Array.from({ length: 200 }, () => game("chord", o).map((s) => s.chordStep).join(" "))).size).toBeGreaterThan(190);
    }
  });

  test("des réglages gardés d’avant passent aussi à « Mélangés », une fois ; « Dans l’ordre » choisi ensuite est respecté", () => {
    const g = CUSTOM_GAMES.chord[0];
    const old = { ...customOptions(g), rootPc: 7, cadenceOrder: "order" as const, v: undefined };
    const now = customOptions(g, old);
    expect([now.cadenceOrder, now.rootPc]).toEqual(["mix", 7]);
    expect(customOptions(g, { ...now, cadenceOrder: "order" }).cadenceOrder).toBe("order");
  });
});
