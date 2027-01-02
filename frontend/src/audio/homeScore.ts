/**
 * The app's background music (FS-121), written for it: a bossa in G, AABA. Once with its theme, once by the
 * band alone, and round again: 64 bars. The band is the app's — double bass,
 * kit, classical guitar — and a hollow-body guitar plays the theme. Not mixed on the phone: this score is turned into
 * assets/sounds/ambiance.mp3 once, by scripts/build-ambiance.sh. Pure: homeScore.test.ts.
 */
import { pieceChords, renderPiece, type Note, type Piece, type Step } from "@/src/audio/piece";

export const TEMPO = 112;
const KEY = 7; // G
const [I, IV, vi, ii, V, iii, VI, bVII]: Step[] = [
  [0, "", "∆7", "I"], [5, "", "∆7", "IV"], [9, "m", "m7", "vi"], [2, "m", "m7", "ii"],
  [7, "", "7", "V"], [4, "m", "m7", "iii"], [9, "", "7", "VI"], [10, "", "7", "♭VII"],
];
const A = [I, vi, ii, V, iii, VI, ii, V];
const CHORUS: Step[] = [...A, ...A, IV, bVII, iii, VI, ii, V, I, V, ...A];
/** One chord a bar: the chorus with the theme, then the same by the band alone. */
export const STEPS: Step[] = [...CHORUS, ...CHORUS];
export const BAND_ALONE_FROM = CHORUS.length;

// The bars are counted in their section.
// The idea: three notes climbing the chord, the last one held — then the same answer a step higher.
const A_HEAD: Note[] = [
  [0, 0, 1.4, 71], [0, 1.5, 0.9, 74], [0, 2.5, 1.5, 78],
  [1, 0, 1.4, 76], [1, 1.5, 0.5, 74], [1, 2, 1.9, 71],
  [2, 0, 1.4, 72], [2, 1.5, 0.9, 76], [2, 2.5, 1.5, 79],
  [3, 0, 1.4, 78], [3, 1.5, 0.5, 76], [3, 2, 1.9, 72],
  [4, 0, 1.4, 74], [4, 1.5, 0.9, 71], [4, 2.5, 1.4, 69],
  [5, 0, 1.4, 68], [5, 1.5, 0.9, 71], [5, 2.5, 1.5, 74],
];
const A1: Note[] = [...A_HEAD, [6, 0, 1.9, 72], [6, 2, 0.5, 71], [6, 2.5, 1.4, 69], [7, 0.5, 0.5, 66], [7, 1, 0.5, 69], [7, 1.5, 0.9, 72], [7, 2.5, 1.3, 76]];
const A2: Note[] = [...A_HEAD, [6, 0, 1.4, 72], [6, 1.5, 0.9, 76], [6, 2.5, 1.5, 74], [7, 0, 0.9, 72], [7, 1, 0.5, 71], [7, 1.5, 1.6, 69]];
const B: Note[] = [
  [0, 0, 2.4, 76], [0, 2.5, 1.5, 79], [1, 0, 2.4, 75], [1, 2.5, 1.4, 72],
  [2, 0, 2.4, 74], [2, 2.5, 1.5, 78], [3, 0, 1.4, 74], [3, 1.5, 0.9, 71], [3, 2.5, 1.4, 68],
  [4, 0.5, 0.9, 69], [4, 1.5, 0.9, 72], [4, 2.5, 1.5, 76], [5, 0, 1.4, 78], [5, 1.5, 0.9, 76], [5, 2.5, 1.4, 72],
  [6, 0, 3.4, 71], [7, 2.5, 0.5, 69], [7, 3, 0.9, 72],
];
const A3: Note[] = [
  ...A_HEAD, [6, 0, 1.4, 72], [6, 1.5, 0.9, 76], [6, 2.5, 1.5, 79], [7, 0, 1.4, 78], [7, 1.5, 0.5, 76], [7, 2, 0.9, 74], [7, 3, 0.9, 69],
  // It lands as the band goes on alone, and lets its last note ring over it.
  [8, 0, 1.4, 71], [8, 1.5, 0.9, 74], [8, 2.5, 5, 78],
];
/** The theme, bar by bar. In the last A it is doubled an octave below. */
export const THEME: Note[] = [A1, A2, B, A3].flatMap((part, k) => part.map(([bar, at, len, midi]): Note => [bar + k * 8, at, len, midi]));
export const OCTAVES_FROM = 24;
/** The theme over the band: about 3 dB above it where a phone is heard (over 300 Hz). */
const LEAD = 2;

export const HOME: Piece = { style: "bossa", tempo: TEMPO, key: KEY, steps: STEPS, theme: THEME, octaves: (bar) => bar >= OCTAVES_FROM, drums: 0.45, lead: LEAD };
export const homeChords = () => pieceChords(HOME);
export const renderHomeMusic = (lead = true) => renderPiece(HOME, lead);
