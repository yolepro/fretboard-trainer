// FS-95 — Explorer › Chromatismes : des notes étrangères qui mènent, demi-ton par demi-ton, à une note de l’accord.
import { APPROACHES, CHROMA_CHORDS, approachPhrase, approachPlaces, bebopLine, bebopPlaces, degreeLabel, twoFiveOne, twoFivePlaces, type ChromaNote } from "./approaches";
import { noteName } from "./score";
import { TUNING, pcOf } from "./theory";

const FRETS = 22;
const names = (ns: ChromaNote[]) => ns.map((n) => noteName(n.sp, "english")).join(" ").replace(/#/g, "♯").replace(/b/g, "♭");
const chord = (id: string) => CHROMA_CHORDS.find((c) => c.id === id)!;
const approach = (id: string) => APPROACHES.find((a) => a.id === id)!;
const KEYS = Array.from({ length: 12 }, (_, i) => i);
const TONES = [1, 3, 5, 7] as const;
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

const fits = (ns: ChromaNote[], span: number) => {
  ns.forEach((n) => {
    expect(TUNING[n.string] + n.fret).toBe(n.midi); // la case donne bien la note
    expect(n.fret).toBeGreaterThanOrEqual(1);
    expect(n.fret).toBeLessThanOrEqual(FRETS);
    expect(pcOf(NATURAL[n.sp.letter] + n.sp.acc)).toBe(pcOf(n.midi)); // le nom écrit aussi
    expect(Math.abs(n.sp.acc)).toBeLessThanOrEqual(2);
  });
  const fr = ns.map((n) => n.fret);
  expect(Math.max(...fr) - Math.min(...fr) + 1).toBeLessThanOrEqual(span);
};
const phrase = (key: number, c: string, t: (typeof TONES)[number], a: string, off = false, at = 0) =>
  approachPhrase(key, chord(c), t, approach(a), off, approachPlaces(key, chord(c), t, FRETS)[at], "sharp");

describe("Approcher une note de l’accord", () => {
  test("C∆7, cible E : D♯, F, D–D♯, F♯–F, comme dans la proposition", () => {
    const tail = (a: string) => names(phrase(0, "maj7", 3, a).filter((n) => n.role !== "lead"));
    expect(tail("below")).toBe("D♯ E");
    expect(tail("above")).toBe("F E");
    expect(tail("below2")).toBe("D D♯ E");
    expect(tail("above2")).toBe("F♯ F E");
  });

  test("l’écriture reste lisible : B–B♭ et non C♭–B♭, F–F♯ et non E♯–F♯", () => {
    const tail = (k: number, c: string, t: (typeof TONES)[number], a: string) => names(phrase(k, c, t, a).filter((n) => n.role !== "lead"));
    expect(tail(0, "dom7", 7, "above")).toBe("B B♭");
    expect(tail(2, "maj7", 3, "below")).toBe("F F♯");
    expect(tail(0, "m7", 3, "below")).toBe("D E♭");
    expect(tail(0, "maj7", 5, "above")).toBe("A♭ G");
  });

  test("toutes les tonalités, tous les accords, cibles, approches et endroits : la cible est la dernière note, sur le temps ; décalée, à côté", () => {
    for (const key of KEYS) for (const c of CHROMA_CHORDS) for (const t of TONES) {
      const places = approachPlaces(key, c, t, FRETS);
      expect(places.length).toBeGreaterThanOrEqual(4);
      for (const p of places) for (const a of APPROACHES) for (const off of [false, true]) {
        const ns = approachPhrase(key, c, t, a, off, p, "sharp");
        const last = ns[ns.length - 1];
        expect(last).toMatchObject({ role: "target", string: p.string, fret: p.fret });
        expect(pcOf(last.midi)).toBe(pcOf(key + c.semis[t]!));
        expect((ns.length - 1) % 2).toBe(off ? 1 : 0); // en croches : pair = sur le temps
        const steps = ns.filter((n) => n.role === "approach");
        expect(steps.map((n) => n.midi - last.midi)).toEqual(a.offsets);
        steps.forEach((n) => expect(n.string).toBe(last.string)); // la même corde : on voit les cases
        ns.filter((n) => n.role === "lead").forEach((n) => expect([1, 3, 5, 7].map((d) => pcOf(key + c.semis[d as 1 | 3 | 5 | 7]!))).toContain(pcOf(n.midi)));
        fits(ns, 6);
      }
    }
  });
});

describe("La gamme bebop : huit notes au lieu de sept", () => {
  const onBeats = (c: string, added: boolean) =>
    bebopLine(0, chord(c), added, bebopPlaces(0, chord(c), FRETS)[0], "sharp").filter((_, i) => i % 2 === 0 && i < 8).map((n) => n.label).join(" ");

  test("C7 : C B B♭ A G F E D C, les notes de C7 tombent sur les temps ; sans le B, elles tombent à côté", () => {
    expect(names(bebopLine(0, chord("dom7"), true, bebopPlaces(0, chord("dom7"), FRETS)[0], "sharp"))).toBe("C B B♭ A G F E D C");
    expect(onBeats("dom7", true)).toBe("1 ♭7 5 3");
    expect(onBeats("dom7", false)).toBe("1 6 4 2");
  });

  test("Cm7 : 1 ♭7 5 ♭3 sur les temps ; C∆7 : 1 6 5 3, c’est-à-dire C6", () => {
    expect(onBeats("m7", true)).toBe("1 ♭7 5 ♭3");
    expect(onBeats("maj7", true)).toBe("1 6 5 3");
  });

  test("toutes les tonalités et positions : on descend d’une octave, la main reste sur 5 cases, l’arrivée est sur le temps", () => {
    for (const key of KEYS) for (const c of CHROMA_CHORDS) {
      const places = bebopPlaces(key, c, FRETS);
      expect(places.length).toBeGreaterThanOrEqual(3);
      for (const p of places) for (const added of [true, false]) {
        const ns = bebopLine(key, c, added, p, "sharp");
        expect(ns).toHaveLength(added ? 9 : 8);
        expect(ns[0].midi - ns[ns.length - 1].midi).toBe(12);
        ns.slice(1).forEach((n, i) => expect(n.midi).toBeLessThan(ns[i].midi));
        expect(ns.filter((n) => n.role === "approach")).toHaveLength(added ? 1 : 0);
        fits(ns, 5);
      }
    }
  });
});

describe("En musique : II–V–I, la tierce de chaque accord sur le premier temps", () => {
  test("en C, par-dessous : F… A♯ → B… D♯ → E", () => {
    const bars = twoFiveOne(0, approach("below"), twoFivePlaces(0, FRETS)[0], "sharp");
    expect(bars.map((b) => b.symbol)).toEqual(["m7", "7", "maj7"]);
    expect(bars.map((b) => names(b.notes))).toEqual(["F A C A♯", "B D F D♯", "E"]);
  });

  test("par-dessus : la note d’approche n’est jamais jouée deux fois de suite", () => {
    const bars = twoFiveOne(0, approach("above"), twoFivePlaces(0, FRETS)[0], "sharp");
    expect(bars.map((b) => names(b.notes))).toEqual(["F C A C", "B F D F", "E"]);
  });

  test("double par-dessous : F C A A♯ B, on ne répète pas le A", () => {
    const bars = twoFiveOne(0, approach("below2"), twoFivePlaces(0, FRETS)[0], "sharp");
    expect(bars.map((b) => names(b.notes))).toEqual(["F C A A♯", "B F D D♯", "E"]);
  });

  test("toutes les tonalités, toutes les approches, et sans chromatisme : quatre notes par mesure, la main reste sur 5 cases", () => {
    for (const key of KEYS) {
      const places = twoFivePlaces(key, FRETS);
      expect(places.length).toBeGreaterThanOrEqual(2);
      for (const p of places) for (const a of [null, ...APPROACHES]) {
        const bars = twoFiveOne(key, a, p, "sharp");
        expect(bars.map((b) => b.notes.length)).toEqual([4, 4, 1]);
        bars.forEach((b, i) => {
          expect(b.notes[0]).toMatchObject({ role: "target", tone: 3 });
          expect(pcOf(b.notes[0].midi)).toBe(pcOf(key + [5, 11, 4][i]));
        });
        const all = bars.flatMap((b) => b.notes);
        expect(all.filter((n) => n.role === "approach")).toHaveLength(a ? 2 * a.offsets.length : 0);
        all.slice(1).forEach((n, i) => expect(n.midi).not.toBe(all[i].midi));
        fits(all, 5);
      }
    }
  });
});

test("les degrés étrangers se lisent depuis la tonique : D♯ est le ♯2 de C, A♭ son ♭6", () => {
  expect(degreeLabel(0, { letter: 0, acc: 0 }, 63, { letter: 1, acc: 1 })).toBe("♯2");
  expect(degreeLabel(0, { letter: 0, acc: 0 }, 68, { letter: 5, acc: -1 })).toBe("♭6");
  expect(degreeLabel(10, { letter: 6, acc: -1 }, 58, { letter: 6, acc: -1 })).toBe("1");
});
