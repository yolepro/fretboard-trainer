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
  /** The notes, in eighths. (x): a note of the figure; [x]: the target. « /37 »: played on string 3, fret 7, so that the figure stays on one string. */
  line: string;
  /** What the figure is, then what to listen for. */
  what: string;
  hear: string;
  chord?: "dom7"; // over C7 (otherwise C∆7)
};

const UP = "C3 D3 E3 F3 G3 A3 B3 C4";
const PLAIN = { id: "plain", name: "Gamme seule", hear: "Retiens cette phrase : seule la fin va changer." };

export const CHROMA_CARDS: Record<ChromaCardId, { title: string; examples: ChromaExample[] }> = {
  chromatic: {
    title: "Chromatismes",
    examples: [
      { ...PLAIN, line: `${UP} B3 A3 G3 F3 E3 D3 C3 D3 [E3]`, what: "La gamme de C, jusqu’à E." },
      { id: "passing", name: "Note de passage", line: `${UP} B3 A3 G3 F3 E3 C3 D3 (D#3/46) [E3/47]`, what: "D♯ se glisse entre D et E, deux notes de la gamme.", hear: "On glisse vers E, case par case." },
      { id: "neighbor", name: "Broderie", line: `${UP} B3 A3 G3 F3 E3 D3 E3 (D#3) [E3]`, what: "On quitte E d’une case, et on y revient.", hear: "E ne bouge pas vraiment : il est décoré." },
      { id: "bebop", name: "Gamme bebop", chord: "dom7", line: "C4 (B3) Bb3 A3 G3 F3 E3 D3 C3 D3 E3 F3 G3 A3 Bb3 (B3) [C4]", what: "Sur C7, on ajoute B : huit notes au lieu de sept.", hear: "C, B♭, G et E tombent sur les temps : c’est C7." },
    ],
  },
  approach: {
    title: "Notes d’approche",
    examples: [
      { ...PLAIN, line: `${UP} B3 A3 G3 F3 E3 D3 E3 F3 [G3]`, what: "La gamme de C, jusqu’à G : la cible." },
      { id: "diatonic", name: "Diatonique", line: `${UP} B3 A3 G3 F3 E3 F3 G3 (A3/37) [G3]`, what: "A, la voisine de G dans la gamme.", hear: "Doux, sans tension : rien d’étranger à la gamme." },
      { id: "below", name: "Par-dessous", line: `${UP} B3 A3 G3 F3 E3 D3 E3 (F#3) [G3]`, what: "F♯, une case sous la cible.", hear: "F♯ tire vers le haut : l’oreille attend G." },
      { id: "above", name: "Par-dessus", line: `${UP} B3 A3 G3 F3 E3 F3 G3 (Ab3) [G3]`, what: "A♭, une case au-dessus de la cible.", hear: "A♭ retombe sur G, plus sombre que par-dessous." },
      { id: "double", name: "Double", line: `${UP} B3 A3 G3 F3 E3 D3 (F3) (F#3) [G3]`, what: "Deux cases sous la cible, puis une.", hear: "L’élan commence plus tôt : on entend G arriver." },
      { id: "appoggiatura", name: "Appoggiature", line: `${UP} B3 A3 G3 F3 E3 F3 G3 A3 (Ab3) [G3]`, what: "A♭ prend le temps, G arrive une croche après.", hear: "La tension est sur le temps, puis se résout." },
    ],
  },
  enclosure: {
    title: "Enclosures",
    examples: [
      { ...PLAIN, line: `${UP} B3 A3 G3 F3 E3 D3 E3 F3 [G3]`, what: "La gamme de C, jusqu’à G : la cible." },
      { id: "diatonic", name: "Diatonique", line: `${UP} B3 A3 G3 F3 E3 G3 (A3/37) (F3) [G3]`, what: "A puis F, les deux voisines de G dans la gamme.", hear: "La cible est cernée, sans note étrangère." },
      { id: "mixed", name: "Mixte", line: `${UP} B3 A3 G3 F3 E3 G3 (A3/37) (F#3) [G3]`, what: "A, de la gamme, puis F♯, une case sous la cible.", hear: "Très courante en jazz : le demi-ton donne l’élan." },
      { id: "chromatic", name: "Chromatique", line: `${UP} B3 A3 G3 F3 E3 G3 (Ab3) (F#3) [G3]`, what: "A♭ puis F♯ : une case de chaque côté.", hear: "La plus tendue : G arrive comme un soulagement." },
      { id: "reversed", name: "Inversée", line: `${UP} B3 A3 G3 F3 E3 D3 (F#3) (A3/37) [G3]`, what: "F♯ puis A : le dessous d’abord, puis le dessus.", hear: "Même geste, mais la phrase retombe sur G." },
      { id: "extended", name: "Étendue", line: `${UP} B3 A3 G3 E3 G3 (A3/37) (Ab3) (F#3) [G3]`, what: "A, A♭, F♯ : trois notes tournent autour de G.", hear: "Le son du bebop : la cible se fait attendre." },
    ],
  },
};

export type ChromaNote = { midi: number; name: string; sp: Spelled; role: "scale" | "figure" | "target"; string: number; fret: number };

const NATURAL = [0, 2, 4, 5, 7, 9, 11];
/** Where each note is played: the hand stays between frets 1 and 7 (C on the A string, fret 3). */
const CELLS: Record<number, [number, number]> = {
  48: [4, 3], 50: [4, 5], 51: [3, 1], 52: [3, 2], 53: [3, 3], 54: [3, 4], 55: [3, 5], 56: [3, 6], 57: [2, 2], 58: [2, 3], 59: [2, 4], 60: [2, 5],
};

export function lineOf(x: ChromaExample): ChromaNote[] {
  return x.line.split(" ").map((w) => {
    const [, letter, sign, octave, onString, atFret] = /([A-G])([#b]?)(\d)(?:\/(\d)(\d))?/.exec(w)!;
    const l = "CDEFGAB".indexOf(letter);
    const acc = sign === "#" ? 1 : sign === "b" ? -1 : 0;
    const midi = 12 * (Number(octave) + 1) + NATURAL[l] + acc;
    const [string, fret] = onString ? [Number(onString), Number(atFret)] : CELLS[midi];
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

/** The note to light at `beat` (the phrase loops every PHRASE_BEATS); null in the silence of the last bar. */
export function noteAt(notes: { beat: number; beats: number }[], beat: number, loop: boolean): number | null {
  const b = loop ? ((beat % PHRASE_BEATS) + PHRASE_BEATS) % PHRASE_BEATS : beat;
  const i = notes.findIndex((n) => b >= n.beat && b < n.beat + n.beats);
  return i < 0 ? null : i;
}

/**
 * The moves the arrows show: through the figure, from note to note, into the target. `before`: also the scale note the
 * figure leaves (Chromatismes: a passing note links two notes). The bebop scale: its first passing note only.
 */
export function moves(line: ChromaNote[], before: boolean): { from: ChromaNote; to: ChromaNote }[] {
  const first = line.findIndex((n) => n.role === "figure");
  if (first < 0) return [];
  const out: { from: ChromaNote; to: ChromaNote }[] = [];
  let i = before ? first - 1 : first;
  do out.push({ from: line[i], to: line[i + 1] });
  while (line[++i].role === "figure");
  return out;
}
