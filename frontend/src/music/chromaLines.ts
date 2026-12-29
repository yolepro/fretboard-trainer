/**
 * Explorer › Chromatismes, Notes d’approche, Enclosures (FS-95, FS-94): the principle, by ear. Everything is in C, in one
 * place of the neck. A phrase of two bars in eighth notes — the scale up, then down — lands on a target on beat 1 of the
 * third bar. « La gamme seule » first; each example then plays the same phrase, ending with its figure.
 */
import type { Spelled } from "./score";

export type ChromaCardId = "chromatic" | "approach" | "enclosure";
export type ChromaExample = {
  id: string;
  name: string;
  /** The notes, in eighths. (x): a note of the figure; [x]: the target. */
  line: string;
  /** What the figure is, then what to listen for. */
  what: string;
  hear: string;
  chord?: "dom7"; // over C7 (otherwise C∆7)
};

const UP = "C3 D3 E3 F3 G3 A3 B3 C4";
const PLAIN = { id: "plain", name: "Gamme seule", hear: "Retiens cette phrase : c’est elle que chaque exemple va transformer." };

export const CHROMA_CARDS: Record<ChromaCardId, { title: string; idea: string; examples: ChromaExample[] }> = {
  chromatic: {
    title: "Chromatismes",
    idea: "Les notes hors de la gamme : de passage, elles donnent de l’élan.",
    examples: [
      { ...PLAIN, line: `${UP} B3 A3 G3 F3 E3 D3 C3 D3 [E3]`, what: "La gamme de C majeur monte, redescend et se pose sur E." },
      { id: "passing", name: "Note de passage", line: `${UP} B3 A3 G3 F3 E3 C3 D3 (D#3) [E3]`, what: "D♯ se glisse entre D et E, deux notes de la gamme.", hear: "La ligne avance case par case : on glisse vers E au lieu d’y sauter." },
      { id: "neighbor", name: "Broderie", line: `${UP} B3 A3 G3 F3 E3 D3 E3 (D#3) [E3]`, what: "On quitte E d’une case, et on y revient.", hear: "E ne bouge pas vraiment : il est décoré." },
      { id: "bebop", name: "Gamme bebop", chord: "dom7", line: "C4 (B3) Bb3 A3 G3 F3 E3 D3 C3 D3 E3 F3 G3 A3 Bb3 (B3) [C4]", what: "Sur C7, on ajoute B entre C et B♭ : huit notes au lieu de sept.", hear: "Avec le métronome : C, B♭, G et E, les notes de C7, tombent sur les temps." },
    ],
  },
  approach: {
    title: "Notes d’approche",
    idea: "Une note qui en prépare une autre : la cible.",
    examples: [
      { ...PLAIN, line: `${UP} B3 A3 G3 F3 E3 D3 E3 F3 [G3]`, what: "La gamme de C majeur monte, redescend et se pose sur G, la cible." },
      { id: "diatonic", name: "Diatonique", line: `${UP} B3 A3 G3 F3 E3 F3 G3 (A3) [G3]`, what: "A est la voisine de G dans la gamme : aucune note étrangère.", hear: "Doux, sans tension : une approche n’est pas toujours chromatique." },
      { id: "below", name: "Par-dessous", line: `${UP} B3 A3 G3 F3 E3 D3 E3 (F#3) [G3]`, what: "F♯, une case sous la cible.", hear: "F♯ tire vers le haut : l’oreille attend G." },
      { id: "above", name: "Par-dessus", line: `${UP} B3 A3 G3 F3 E3 F3 G3 (Ab3) [G3]`, what: "A♭, une case au-dessus de la cible.", hear: "A♭ retombe sur G, plus sombre que par-dessous." },
      { id: "double", name: "Double", line: `${UP} B3 A3 G3 F3 E3 D3 (F3) (F#3) [G3]`, what: "Deux cases sous la cible, puis une.", hear: "L’élan commence plus tôt : on entend G arriver." },
      { id: "appoggiatura", name: "Appoggiature", line: `${UP} B3 A3 G3 F3 E3 F3 G3 A3 (Ab3) [G3]`, what: "La note d’approche tombe sur le temps, la cible une croche après.", hear: "Avec le métronome : la tension est sur le temps, elle se résout juste après." },
    ],
  },
  enclosure: {
    title: "Enclosures",
    idea: "On entoure la cible, par-dessus et par-dessous, avant de la jouer.",
    examples: [
      { ...PLAIN, line: `${UP} B3 A3 G3 F3 E3 D3 E3 F3 [G3]`, what: "La gamme de C majeur monte, redescend et se pose sur G, la cible." },
      { id: "diatonic", name: "Diatonique", line: `${UP} B3 A3 G3 F3 E3 G3 (A3) (F3) [G3]`, what: "A puis F : les deux voisines de G dans la gamme.", hear: "La cible est cernée, sans aucune note étrangère." },
      { id: "mixed", name: "Mixte", line: `${UP} B3 A3 G3 F3 E3 G3 (A3) (F#3) [G3]`, what: "A, note de la gamme, puis F♯, une case sous la cible.", hear: "La plus courante en jazz : le demi-ton donne l’élan final." },
      { id: "chromatic", name: "Chromatique", line: `${UP} B3 A3 G3 F3 E3 G3 (Ab3) (F#3) [G3]`, what: "A♭ puis F♯ : une case de chaque côté.", hear: "La plus tendue : G sonne comme une délivrance." },
      { id: "reversed", name: "Inversée", line: `${UP} B3 A3 G3 F3 E3 D3 (F#3) (A3) [G3]`, what: "F♯ puis A : le dessous d’abord, le dessus ensuite.", hear: "Même encerclement, mais la phrase retombe sur G." },
      { id: "extended", name: "Étendue", line: `${UP} B3 A3 G3 E3 G3 (A3) (Ab3) (F#3) [G3]`, what: "A, A♭, F♯ : trois notes tournent autour de G.", hear: "Le son du bebop : la cible se fait attendre." },
    ],
  },
};

export type ChromaNote = { midi: number; name: string; sp: Spelled; role: "scale" | "figure" | "target"; string: number; fret: number };

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
/** Where each note is played: the hand stays between frets 1 and 6 (C on the A string, fret 3). The figure stays on the target’s string. */
const CELLS: Record<number, [number, number]> = {
  48: [4, 3], 50: [4, 5], 51: [3, 1], 52: [3, 2], 53: [3, 3], 54: [3, 4], 55: [3, 5], 56: [3, 6], 57: [2, 2], 58: [2, 3], 59: [2, 4], 60: [2, 5],
};

export function lineOf(x: ChromaExample): ChromaNote[] {
  return x.line.split(" ").map((w) => {
    const [, letter, sign, octave] = /([A-G])([#b]?)(\d)/.exec(w)!;
    const l = "CDEFGAB".indexOf(letter);
    const acc = sign === "#" ? 1 : sign === "b" ? -1 : 0;
    const midi = 12 * (Number(octave) + 1) + NATURAL[l] + acc;
    const [string, fret] = CELLS[midi];
    return { midi, name: letter + (acc > 0 ? "♯" : acc < 0 ? "♭" : ""), sp: { letter: l, acc }, role: w[0] === "(" ? "figure" : w[0] === "[" ? "target" : "scale", string, fret };
  });
}
export const PHRASE_BEATS = 16; // four bars: the last one breathes before the loop
/** When each note is heard, in beats: `off` is the place of the off-beat (0.5 straight, 2/3 swung). The last one holds to the end of its bar. */
export function soundOf(line: ChromaNote[], off: number): { midi: number; beat: number; beats: number }[] {
  const at = (i: number) => Math.floor(i / 2) + (i % 2 ? off : 0);
  return line.map((n, i) => {
    const beat = at(i);
    const end = i < line.length - 1 ? at(i + 1) : 4 * Math.ceil((beat + 1) / 4);
    return { midi: n.midi, beat, beats: end - beat };
  });
}
