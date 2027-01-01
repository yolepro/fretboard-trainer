// S'exercer › Gamme en enclosures : chaque note de la position est entourée, de l'aigu au grave
// (d'après l'exercice de Jared, Sound Guitar Lessons, montré en C majeur, cases 4 à 8).
import { enclosureAt, enclosureLine, enclosureSpelling, enclosureMoves, enclosureScales, enclosureView } from "./enclosures";
import { positionLadder } from "./exercises";
import { noteName } from "./score";
import { SCALES, TUNING, boxVariant, scaleBoxes, type BoxWindow } from "./theory";

const scale = (id: string) => SCALES.find((s) => s.id === id)!;
const KEYS = Array.from({ length: 12 }, (_, i) => i);
const line = (pc: number, id: string, w: BoxWindow) => enclosureLine(positionLadder(pc, scale(id), w), w);
/** C majeur, cases 4 à 8 : la position de la vidéo. */
const VIDEO = scaleBoxes(0, scale("major"), true).find((b) => b.min === 4 && b.max === 8)!;
const names = (pc: number, id: string, w: BoxWindow) => {
  const l = line(pc, id, w);
  return enclosureSpelling(l, pc, scale(id), "sharp").map((s) => noteName(s, "english").replace("#", "♯").replace("b", "♭"));
};

test("C majeur, la première octave de la vidéo : C A A♯ B, B B♭ G G♯ A, A A♭ F F♯ G, G G♭ E F, F D D♯ E…", () => {
  expect(names(0, "major", VIDEO).slice(0, 25).join(" ")).toBe("C A A♯ B B♭ G G♯ A A♭ F F♯ G G♭ E F D D♯ E E♭ C C♯ D D♭ B C");
});

test("les cases de la vidéo : C case 8, A case 5, B case 7 sur le Mi aigu ; puis F case 6 sur la corde de Si", () => {
  const steps = line(0, "major", VIDEO).steps;
  expect(steps.slice(0, 4).map((s) => [s.loc!.string, s.loc!.fret])).toEqual([[0, 8], [0, 5], [0, 6], [0, 7]]);
  expect(steps[14].loc).toEqual({ string: 1, fret: 6 });
});

test("la note entourée, pour le manche : pendant C A A♯, c’est B ; dès B, c’est A", () => {
  const l = line(0, "major", VIDEO);
  const goal = (i: number) => l.steps[enclosureAt(l, i).target].midi % 12;
  expect([0, 1, 2, 3, 4].map(goal)).toEqual([11, 11, 11, 9, 9]);
});

test("les trois gammes, toutes les tonalités et positions : on arrive toujours sur la cible par un demi-ton, une note de la gamme de chaque côté", () => {
  expect(enclosureScales()).toEqual(["major", "harmonic", "melodic"]); // pas de modes : ils ont les mêmes enclosures que leur majeure
  for (const id of enclosureScales()) for (const pc of KEYS) for (const b of scaleBoxes(pc, scale(id), true)) {
    const l = enclosureLine(positionLadder(pc, scale(id), b), b);
    const notes = positionLadder(pc, scale(id), b).map((s) => s.midi).reverse();
    const targets = l.targets.map((i) => l.steps[i].midi);
    expect(targets).toEqual(notes.slice(1, -1)); // toutes les notes, sauf la plus aiguë et la plus grave, qui n'ont pas de voisine
    l.targets.forEach((i, k) => {
      const start = k ? l.targets[k - 1] : 0;
      const t = l.steps[i].midi;
      const cell = l.steps.slice(start, i).map((s) => s.midi);
      const above = cell.filter((m) => m > t);
      const below = cell.filter((m) => m < t);
      expect(above[above.length - 1]).toBe(t + 1); // au-dessus, on s'approche jusqu'au demi-ton
      expect(below[0]).toBe(notes[k + 2]); // on saute sur la note suivante de la gamme
      expect([...below, t]).toEqual(Array.from({ length: t - below[0] + 1 }, (_, j) => below[0] + j)); // et on remonte par demi-tons
    });
    expect(l.steps.length % 2).toBe(0); // des croches : la boucle repart sur un temps
    l.steps.forEach((s, i) => {
      expect(TUNING[s.loc!.string] + s.loc!.fret).toBe(s.midi);
      expect(s.loc!.fret).toBeGreaterThanOrEqual(0);
      expect(s.loc!.fret).toBeGreaterThanOrEqual(b.min - 1);
      expect(s.loc!.fret).toBeLessThanOrEqual(b.max + 1); // la main reste en place
      if (i) expect(s.midi).not.toBe(l.steps[i - 1].midi);
    });
  }
});

test("une octave plus haut aussi (2/2)", () => {
  const w = boxVariant(VIDEO, 1);
  expect(line(0, "major", w).steps.map((s) => s.midi - 12)).toEqual(line(0, "major", VIDEO).steps.map((s) => s.midi));
});

test("en bémols aussi, l’écriture suit la gamme : E♭ majeur garde B♭ et A♭, et passe par B et A", () => {
  const b = scaleBoxes(3, scale("major"), true)[0];
  const w = names(3, "major", b);
  expect(w.some((n) => /♯♯|♭♭|E♯|B♯|C♭|F♭/.test(n))).toBe(false);
});

test("les flèches : elles partent du demi-ton au-dessus et finissent sur la cible (B♭ G G♯ A ; pour B, elles partent de C)", () => {
  const l = line(0, "major", VIDEO);
  const midis = (i: number) => enclosureMoves(l, i).map((m) => [m.from.string, m.from.fret, m.to.string, m.to.fret]);
  expect(midis(0)).toEqual([[0, 8, 0, 5], [0, 5, 0, 6], [0, 6, 0, 7]]);
  expect(midis(3)).toHaveLength(3);
  for (let i = 0; i < l.steps.length; i++) {
    const m = enclosureMoves(l, i);
    expect(m[m.length - 1].to).toEqual(l.steps[enclosureAt(l, i).target].loc);
  }
});

test("le manche montre aussi les cases à côté de la position : C majeur, cases 4 à 8 ; pos. 7 à 10, de 6 à 11", () => {
  const b = scaleBoxes(0, scale("major"), true).find((x) => x.min === 7 && x.max === 10)!;
  expect(enclosureView(line(0, "major", b), b)).toEqual(expect.objectContaining({ min: 7, max: 10, from: 6, reach: 11 }));
});
