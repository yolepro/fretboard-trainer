/**
 * The app's background music (FS-121), written for it: a bossa in G, AABA. Once with its theme, once by the
 * band alone, and round again: 64 bars. The band is the app's — double bass,
 * kit, classical guitar — and a hollow-body guitar plays the theme. Not mixed on the phone: this score is turned into
 * assets/sounds/ambiance.mp3 once, by scripts/build-ambiance.sh. Pure: homeScore.test.ts.
 */
import { renderSwing } from "@/src/audio/backing";
import { pluck, softPeaks } from "@/src/audio/band";
import { mixLevels } from "@/src/audio/mix";
import { grooveHits } from "@/src/audio/groove";
import { bossaStrokes, fromTheOne } from "@/src/audio/phrasing";
import { improChords } from "@/src/music/impro";
import { progressionById, type Progression } from "@/src/music/progressions";
import { pcOf } from "@/src/music/theory";

export const TEMPO = 112;
const KEY = 7; // G
type Step = Progression["steps"][number];
const [I, IV, vi, ii, V, iii, VI, bVII]: Step[] = [
  [0, "", "∆7", "I"], [5, "", "∆7", "IV"], [9, "m", "m7", "vi"], [2, "m", "m7", "ii"],
  [7, "", "7", "V"], [4, "m", "m7", "iii"], [9, "", "7", "VI"], [10, "", "7", "♭VII"],
];
const A = [I, vi, ii, V, iii, VI, ii, V];
const CHORUS: Step[] = [...A, ...A, IV, bVII, iii, VI, ii, V, I, V, ...A];
/** One chord a bar: the chorus with the theme, then the same by the band alone. */
export const STEPS: Step[] = [...CHORUS, ...CHORUS];
export const BAND_ALONE_FROM = CHORUS.length;

type Note = [bar: number, beat: number, len: number, midi: number]; // bar: in its section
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

export const homeChords = () => improChords({ ...progressionById("cycle"), id: "home", steps: STEPS } as Progression, KEY);

/**
 * The whole piece. Its last bar is a break — the band stops after the first beat and leaves a silence — so that the
 * theme comes back in time: a media player cannot loop without a tiny gap, and there it is not heard.
 */
export function renderHomeMusic(lead = true): { mix: Float32Array; rate: number } {
  Object.assign(mixLevels, { guitar: 1, bass: 1, drums: 0.45, click: 1 });
  const chords = homeChords();
  const strokes = bossaStrokes(chords, chords.map(() => 4));
  const r = renderSwing({
    style: "bossa",
    tempo: TEMPO,
    metronome: false,
    volume: 0.5,
    chords: chords.map((c, i) => ({
      root: c.root,
      tones: [pcOf(c.third - c.root), 7, pcOf(c.seventh - c.root)],
      beats: 4,
      hits: grooveHits("bossa", 4, TEMPO, i * 4),
      comp: null,
      strokes: i ? strokes[i] : fromTheOne(strokes[i]),
    })),
  });
  const beat = (60 / TEMPO) * r.rate;
  const sec = (s: number) => Math.round(s * r.rate);
  if (lead)
    THEME.forEach(([bar, at, len, midi], i) => {
      const late = sec(0.012); // laid back, a hair behind the band
      const from = Math.round((bar * 4 + at) * beat) + late;
      const end = Math.min(r.mix.length, from + Math.round(len * beat));
      const strong = at === 0 || len > 1.4;
      const gain = LEAD * (strong ? 1 : 0.85);
      const tau = len > 1 ? 0.09 : 0.05;
      // A long note reached by a slide from the fret below.
      if (len >= 1.9 && from > sec(0.06)) pluck(r.mix, r.rate, "guitar", midi - 1, { at: from - sec(0.055), end: from, tau: 0.012, gain: gain * 0.55, firm: false, take: i });
      pluck(r.mix, r.rate, "guitar", midi, { at: from, end, tau, gain, firm: strong, take: i });
      if (bar >= OCTAVES_FROM) pluck(r.mix, r.rate, "guitar", midi - 12, { at: from + sec(0.006), end, tau, gain: gain * 0.6, firm: false, take: i + 1 });
    });
  const silence = r.mix.length - Math.round(1.5 * beat);
  const fade = Math.round(1.2 * beat);
  for (let i = 0; i < fade; i++) r.mix[silence - 1 - i] *= Math.pow(i / fade, 1.5);
  r.mix.fill(0, silence);
  softPeaks(r.mix);
  return { mix: r.mix, rate: r.rate };
}
