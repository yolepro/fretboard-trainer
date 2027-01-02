/**
 * The music of the Défis tab (FS-125), written for it: a fast jazz blues in B♭, at 200. Four choruses of twelve bars —
 * the riff, the riff in octaves, a solo, the band alone — and round again. scripts/build-ambiance.sh makes
 * assets/sounds/defis.mp3 of it. Pure: gameScore.test.ts.
 */
import { renderPiece, type Note, type Piece, type Step } from "@/src/audio/piece";

const [I, IV, sharpIV, VI, ii, V]: Step[] = [
  [0, "", "7", "I"], [5, "", "7", "IV"], [6, "°", "°7", "♯IV"], [9, "", "7", "VI"], [2, "m", "m7", "ii"], [7, "", "7", "V"],
];
const BLUES: Step[] = [I, IV, I, I, IV, sharpIV, I, VI, ii, V, I, V];
export const CHORUS_BARS = BLUES.length;

// A question climbing to the major third, and its answer coming down; the turnaround walks home.
const RIFF: Note[] = [[0, 0, 0.5, 65], [0, 0.5, 0.5, 67], [0, 1, 0.5, 70], [0, 2.5, 0.5, 73], [0, 3, 0.9, 74]];
const at = (bar: number, notes: Note[]): Note[] => notes.map(([b, ...n]) => [b + bar, ...n]);
const THEME: Note[] = [
  ...RIFF,
  [1, 0.5, 0.5, 72], [1, 1, 0.9, 70], [1, 2.5, 0.5, 67], [1, 3, 0.9, 70],
  ...at(2, RIFF),
  [3, 0, 0.5, 77], [3, 0.5, 0.5, 74], [3, 1.5, 1.9, 70],
  [4, 0, 0.5, 65], [4, 0.5, 0.5, 67], [4, 1, 0.5, 70], [4, 2.5, 0.5, 72], [4, 3, 0.9, 73],
  [5, 0.5, 0.5, 73], [5, 1, 0.9, 70], [5, 2.5, 0.5, 67], [5, 3, 0.9, 64],
  ...at(6, RIFF),
  [7, 0, 0.5, 77], [7, 0.5, 0.5, 74], [7, 1, 0.5, 71], [7, 1.5, 1.9, 67],
  [8, 0, 0.5, 63], [8, 0.5, 0.5, 67], [8, 1, 0.5, 70], [8, 2.5, 0.5, 74], [8, 3, 0.9, 75],
  [9, 0.5, 0.5, 74], [9, 1, 0.9, 72], [9, 2.5, 0.5, 69], [9, 3, 0.9, 63],
  [10, 0, 1.4, 62], [10, 2.5, 0.5, 65], [10, 3, 0.9, 70],
];
const SOLO: Note[] = [
  [0, 0.5, 0.5, 65], [0, 1, 0.5, 68], [0, 1.5, 0.5, 70], [0, 2, 0.5, 74], [0, 2.5, 0.5, 77], [0, 3, 0.5, 74], [0, 3.5, 0.5, 72],
  [1, 0, 1, 73], [1, 1.5, 0.5, 70], [1, 2, 0.5, 67], [1, 2.5, 0.5, 63], [1, 3, 0.5, 65], [1, 3.5, 0.5, 67],
  [2, 0, 1.4, 68], [2, 2, 0.5, 65], [2, 2.5, 0.5, 68], [2, 3, 0.5, 70], [2, 3.5, 0.5, 73],
  [3, 0, 1.4, 74], [3, 2.5, 0.5, 70], [3, 3, 0.9, 68],
  [4, 0.5, 0.5, 67], [4, 1, 0.5, 70], [4, 1.5, 0.5, 73], [4, 2, 0.5, 77], [4, 2.5, 0.5, 75], [4, 3, 0.5, 73], [4, 3.5, 0.5, 70],
  [5, 0, 1, 76], [5, 1.5, 0.5, 73], [5, 2, 0.5, 70], [5, 2.5, 0.5, 67], [5, 3, 0.9, 64],
  [6, 0, 1.4, 65], [6, 2, 0.5, 68], [6, 2.5, 0.5, 70], [6, 3, 0.5, 74], [6, 3.5, 0.5, 77],
  [7, 0, 0.5, 74], [7, 0.5, 0.5, 71], [7, 1, 0.5, 68], [7, 1.5, 0.5, 65], [7, 2, 1.4, 67],
  [8, 0.5, 0.5, 63], [8, 1, 0.5, 67], [8, 1.5, 0.5, 70], [8, 2, 0.5, 74], [8, 2.5, 0.5, 75], [8, 3, 0.5, 74], [8, 3.5, 0.5, 72],
  [9, 0, 1, 75], [9, 1.5, 0.5, 72], [9, 2, 0.5, 69], [9, 2.5, 0.5, 66], [9, 3, 0.9, 65],
  [10, 0, 0.5, 62], [10, 0.5, 0.5, 65], [10, 1, 0.5, 68], [10, 1.5, 1.4, 70],
  [11, 0.5, 0.5, 72], [11, 1, 0.5, 69], [11, 1.5, 0.5, 65], [11, 2, 0.9, 63],
];

export const DEFIS: Piece = {
  style: "jazz",
  tempo: 200,
  key: 10,
  steps: [...BLUES, ...BLUES, ...BLUES, ...BLUES],
  // The last note of the solo lands on the first bar of the band alone.
  theme: [...THEME, ...at(CHORUS_BARS, THEME), ...at(CHORUS_BARS * 2, SOLO), [CHORUS_BARS * 3, 0, 1.9, 62]],
  octaves: (bar) => bar >= CHORUS_BARS && bar < CHORUS_BARS * 2,
  drums: 0.6,
  lead: 2.2,
};
export const renderGameMusic = (lead = true) => renderPiece(DEFIS, lead);
