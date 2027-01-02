/**
 * A piece of background music (FS-121, FS-125) played by the app's band, with a theme by the hollow-body guitar. Used to
 * make the recordings once (scripts/build-ambiance.sh), never on the phone. The scores: homeScore.ts, gameScore.ts.
 */
import { renderSwing } from "@/src/audio/backing";
import { pluck, softPeaks } from "@/src/audio/band";
import { grooveHits } from "@/src/audio/groove";
import { mixLevels } from "@/src/audio/mix";
import { swingRatio } from "@/src/audio/patterns";
import { bossaStrokes, fromTheOne, phraseStrokes } from "@/src/audio/phrasing";
import { improChords, type ImproChord } from "@/src/music/impro";
import { progressionById, type Progression } from "@/src/music/progressions";
import { pcOf } from "@/src/music/theory";

export type Step = Progression["steps"][number];
/** `beat`: a half is the second eighth, swung when the band swings. */
export type Note = [bar: number, beat: number, len: number, midi: number];
export type Piece = {
  style: "bossa" | "jazz";
  tempo: number;
  key: number;
  steps: Step[]; // one chord a bar
  theme: Note[];
  octaves: (bar: number) => boolean; // the bars where the theme is doubled an octave below
  drums: number;
  lead: number; // how loud the theme is
  guitarOut?: (bar: number) => boolean; // the bars where the guitar stops comping
};

export const pieceChords = (p: Piece): ImproChord[] => improChords({ ...progressionById("cycle"), id: "piece", steps: p.steps } as Progression, p.key);

/** Where a beat falls, the second eighths late when the band swings. */
export function swungBeat(p: Piece, b: number): number {
  const ratio = p.style === "jazz" ? swingRatio(p.tempo) : 0.5;
  return Math.abs((b % 1) - 0.5) < 0.01 ? Math.floor(b) + ratio : b;
}
/** The notes of a solo in seconds, for the instruments mixed afterwards (scripts/mix-solos.py). */
export const inSeconds = (p: Piece, notes: Note[]) =>
  notes.map(([bar, at, len, midi]) => {
    const from = bar * 4 + swungBeat(p, at);
    return { t: (from * 60) / p.tempo, d: ((bar * 4 + swungBeat(p, at + len) - from) * 60) / p.tempo, midi, off: at % 1 !== 0 };
  });

/**
 * The whole piece. Its last bar is a break — the band stops after the first beat and leaves a silence — so that the
 * theme comes back in time: a media player cannot loop without a tiny gap, and there it is not heard.
 */
export function renderPiece(p: Piece, lead = true): { mix: Float32Array; rate: number } {
  Object.assign(mixLevels, { guitar: 1, bass: 1, drums: p.drums, click: 1 });
  const chords = pieceChords(p);
  const strokes = (p.style === "bossa" ? bossaStrokes : phraseStrokes)(chords, chords.map(() => 4));
  const r = renderSwing({
    style: p.style,
    tempo: p.tempo,
    metronome: false,
    volume: 0.5,
    chords: chords.map((c, i) => ({
      root: c.root,
      tones: [pcOf(c.third - c.root), pcOf(c.fifth - c.root), pcOf(c.seventh - c.root)],
      beats: 4,
      hits: grooveHits(p.style, 4, p.tempo, i * 4),
      comp: null,
      strokes: p.guitarOut?.(i) ? [] : i ? strokes[i] : fromTheOne(strokes[i]),
    })),
  });
  const beat = (60 / p.tempo) * r.rate;
  const sec = (s: number) => Math.round(s * r.rate);
  const swung = (b: number) => swungBeat(p, b);
  if (lead)
    p.theme.forEach(([bar, at, len, midi], i) => {
      const late = sec(0.012); // laid back, a hair behind the band
      const from = Math.round((bar * 4 + swung(at)) * beat) + late;
      const end = Math.min(r.mix.length, from + Math.round((swung(at + len) - swung(at)) * beat));
      const strong = at === 0 || len > 1.4;
      const gain = p.lead * (strong ? 1 : 0.85);
      const tau = len > 1 ? 0.09 : 0.05;
      // A long note reached by a slide from the fret below.
      if (len >= 1.9 && from > sec(0.06)) pluck(r.mix, r.rate, "guitar", midi - 1, { at: from - sec(0.055), end: from, tau: 0.012, gain: gain * 0.55, firm: false, take: i });
      pluck(r.mix, r.rate, "guitar", midi, { at: from, end, tau, gain, firm: strong, take: i });
      if (p.octaves(bar)) pluck(r.mix, r.rate, "guitar", midi - 12, { at: from + sec(0.006), end, tau, gain: gain * 0.6, firm: false, take: i + 1 });
    });
  const silence = r.mix.length - Math.round(1.5 * beat);
  const fade = Math.round(1.2 * beat);
  for (let i = 0; i < fade; i++) r.mix[silence - 1 - i] *= Math.pow(i / fade, 1.5);
  r.mix.fill(0, silence);
  softPeaks(r.mix);
  return { mix: r.mix, rate: r.rate };
}
